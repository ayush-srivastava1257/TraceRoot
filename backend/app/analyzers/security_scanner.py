from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any

from app.analyzers.repo_scanner import IGNORE_DIRS

SECRET_PATTERNS: list[tuple[str, re.Pattern[str], str, str]] = [
    (
        "Potential hardcoded AWS access key",
        re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
        "critical",
        "CWE-798",
    ),
    (
        "Potential hardcoded GitHub personal access token",
        re.compile(r"\bgh[pousr]_[A-Za-z0-9_]{32,}\b"),
        "critical",
        "CWE-798",
    ),
    (
        "Potential hardcoded Stripe secret/webhook key",
        re.compile(r"\b(?:sk_live|sk_test|whsec)_[A-Za-z0-9]{16,}\b"),
        "high",
        "CWE-798",
    ),
    (
        "Potential hardcoded private key block",
        re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
        "critical",
        "CWE-321",
    ),
]

STATIC_RISK_PATTERNS: list[tuple[str, str, re.Pattern[str], str, str, str]] = [
    (
        "Use of eval() or exec() on potentially dynamic input",
        "vulnerability",
        re.compile(r"(?<![.\w])(?:eval|exec)\s*\("),
        "high",
        "CWE-95",
        "Avoid dynamic evaluation; use safe parsers such as `ast.literal_eval` or explicit dispatch tables.",
    ),
    (
        "TLS certificate verification disabled (`verify=False`)",
        "config",
        re.compile(r"\bverify\s*=\s*False\b"),
        "high",
        "CWE-295",
        "Keep TLS certificate verification enabled and configure a trusted CA bundle instead.",
    ),
    (
        "Permissive wildcard CORS configuration",
        "config",
        re.compile(r"""allow_origins\s*=\s*\[\s*['"]\*['"]\s*\]"""),
        "medium",
        "CWE-942",
        "Restrict `allow_origins` to an explicit allowlist of trusted origins.",
    ),
    (
        "Possible SQL string interpolation inside query execution",
        "vulnerability",
        re.compile(r"""(?:execute|raw)\s*\(\s*f['"].*\{"""),
        "high",
        "CWE-89",
        "Use parameterized queries or ORM bindings rather than f-string interpolation.",
    ),
]


def _run_gitleaks(repo_dir: Path) -> list[dict[str, Any]]:
    if not shutil.which("gitleaks"):
        return []
    findings: list[dict[str, Any]] = []
    try:
        proc = subprocess.run(
            ["gitleaks", "detect", "--no-git", "--source", str(repo_dir), "--report-format", "json", "--report-path", "-"],
            capture_output=True,
            text=True,
            timeout=90,
        )
        if proc.stdout.strip():
            data = json.loads(proc.stdout)
            for item in data[:40]:
                findings.append(
                    {
                        "title": f"Secret detected ({item.get('RuleID', 'credential')})",
                        "category": "secret",
                        "severity": "critical",
                        "cwe": "CWE-798",
                        "file": item.get("File", "unknown"),
                        "line": int(item.get("StartLine", 1)),
                        "tool": "Gitleaks",
                        "description": item.get("Description", "Potential secret committed to source code."),
                        "evidence": "[REDACTED match from Gitleaks]",
                        "remediation": "Rotate the secret immediately and load it from environment variables or a secret manager.",
                    }
                )
    except Exception:
        pass
    return findings


def _run_semgrep(repo_dir: Path) -> list[dict[str, Any]]:
    if not shutil.which("semgrep"):
        return []
    findings: list[dict[str, Any]] = []
    try:
        proc = subprocess.run(
            ["semgrep", "--config", "auto", "--json", "--quiet", str(repo_dir)],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if proc.stdout.strip():
            data = json.loads(proc.stdout)
            for r in data.get("results", [])[:40]:
                extra = r.get("extra", {})
                sev_raw = str(extra.get("severity", "WARNING")).lower()
                sev = "high" if sev_raw == "error" else "medium" if sev_raw == "warning" else "low"
                rel = Path(r.get("path", "")).as_posix()
                try:
                    rel = Path(r.get("path", "")).relative_to(repo_dir).as_posix()
                except Exception:
                    pass
                findings.append(
                    {
                        "title": r.get("check_id", "Semgrep finding").split(".")[-1].replace("-", " ").title(),
                        "category": "vulnerability",
                        "severity": sev,
                        "cwe": None,
                        "file": rel,
                        "line": int(r.get("start", {}).get("line", 1)),
                        "tool": "Semgrep",
                        "description": extra.get("message", "Static rule match reported by Semgrep."),
                        "evidence": str(extra.get("lines", ""))[:240],
                        "remediation": "Review the flagged code path and follow the Semgrep rule guidance.",
                    }
                )
    except Exception:
        pass
    return findings


def scan_security(repo_dir: Path, max_files: int = 500) -> dict[str, Any]:
    """Run external tools when available plus safe built-in static checks."""
    tools_used: list[str] = ["TraceRoot Static Checks"]
    findings: list[dict[str, Any]] = []

    if shutil.which("gitleaks"):
        tools_used.append("Gitleaks")
        findings.extend(_run_gitleaks(repo_dir))

    if shutil.which("semgrep"):
        tools_used.append("Semgrep")
        findings.extend(_run_semgrep(repo_dir))

    scanned = 0
    for root, dirs, filenames in os.walk(repo_dir):
        dirs[:] = [d for d in sorted(dirs) if d not in IGNORE_DIRS]
        for fname in sorted(filenames):
            if scanned >= max_files:
                break
            fpath = Path(root) / fname
            if fpath.suffix.lower() not in {".py", ".ts", ".tsx", ".js", ".jsx", ".env", ".yml", ".yaml", ".json", ".sh"}:
                continue
            scanned += 1
            rel = fpath.relative_to(repo_dir).as_posix()
            try:
                content = fpath.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue

            for idx, line in enumerate(content.splitlines(), start=1):
                for title, regex, sev, cwe in SECRET_PATTERNS:
                    if regex.search(line):
                        findings.append(
                            {
                                "title": title,
                                "category": "secret",
                                "severity": sev,
                                "cwe": cwe,
                                "file": rel,
                                "line": idx,
                                "tool": "Gitleaks" if "Gitleaks" in tools_used else "Config Auditor",
                                "description": "A credential-like literal was detected in repository source.",
                                "evidence": f"{line[:14]}...REDACTED (line {idx})",
                                "remediation": "Remove the literal from source control, rotate the key, and read it from environment configuration.",
                            }
                        )
                stripped = line.strip()
                if stripped.startswith(("#", "//", "/*", "*")):
                    continue
                for title, cat, regex, sev, cwe, rem in STATIC_RISK_PATTERNS:
                    if regex.search(line):
                        findings.append(
                            {
                                "title": title,
                                "category": cat,
                                "severity": sev,
                                "cwe": cwe,
                                "file": rel,
                                "line": idx,
                                "tool": "TraceRoot Static",
                                "description": f"Static pattern matched on line {idx} of `{rel}`.",
                                "evidence": stripped[:220],
                                "remediation": rem,
                            }
                        )

    return {
        "tools_used": tools_used,
        "findings": findings[:80],
    }
