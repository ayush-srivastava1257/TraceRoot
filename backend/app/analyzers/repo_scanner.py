from __future__ import annotations

import ast
import os
import re
from pathlib import Path
from typing import Any

IGNORE_DIRS = {
    ".git",
    "node_modules",
    ".next",
    "__pycache__",
    ".venv",
    "venv",
    "dist",
    "build",
    "coverage",
    ".pytest_cache",
}

TEXT_EXTENSIONS = {
    ".py": "python",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".json": "json",
    ".yml": "yaml",
    ".yaml": "yaml",
    ".toml": "toml",
    ".txt": "text",
    ".md": "markdown",
    ".sql": "sql",
    ".sh": "shell",
}

TS_FUNC_RE = re.compile(r"\b(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(")
TS_CLASS_RE = re.compile(r"\b(?:export\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)")
TS_IMPORT_RE = re.compile(r"""from\s+['"]([^'"]+)['"]""")


def _python_complexity(node: ast.AST) -> int:
    score = 1
    for child in ast.walk(node):
        if isinstance(child, (ast.If, ast.For, ast.AsyncFor, ast.While, ast.ExceptHandler, ast.With, ast.AsyncWith, ast.IfExp)):
            score += 1
        elif isinstance(child, ast.BoolOp):
            score += max(0, len(child.values) - 1)
    return score


def scan_repository(repo_dir: Path, max_files: int = 500) -> dict[str, Any]:
    """Perform deterministic repository indexing, AST symbol extraction, and quality heuristics."""
    files_meta: list[dict[str, Any]] = []
    quality_issues: list[dict[str, Any]] = []
    edges: list[dict[str, str]] = []
    lang_counts: dict[str, int] = {}
    total_loc = 0
    total_complexity = 0
    complex_functions = 0

    for root, dirs, filenames in os.walk(repo_dir):
        dirs[:] = [d for d in sorted(dirs) if d not in IGNORE_DIRS]
        for fname in sorted(filenames):
            if len(files_meta) >= max_files:
                break
            fpath = Path(root) / fname
            rel = fpath.relative_to(repo_dir).as_posix()
            ext = fpath.suffix.lower()
            lang = TEXT_EXTENSIONS.get(ext)
            if not lang:
                continue

            try:
                content = fpath.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue

            loc = content.count("\n") + 1
            total_loc += loc
            lang_counts[lang] = lang_counts.get(lang, 0) + 1

            symbols: list[dict[str, Any]] = []
            imports: list[str] = []

            if lang == "python":
                try:
                    tree = ast.parse(content, filename=rel)
                    for node in ast.walk(tree):
                        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                            cc = _python_complexity(node)
                            total_complexity += cc
                            complex_functions += 1
                            symbols.append({"name": node.name, "kind": "function", "line": node.lineno, "complexity": cc})
                            if cc >= 15:
                                quality_issues.append(
                                    {
                                        "title": f"High cyclomatic complexity in `{node.name}`",
                                        "kind": "complexity",
                                        "severity": "high" if cc >= 22 else "medium",
                                        "file": rel,
                                        "line": node.lineno,
                                        "metric": f"CC = {cc}",
                                        "debt_minutes": cc * 6,
                                        "summary": f"Function `{node.name}` has {cc} decision paths, making it harder to test and maintain.",
                                        "suggestion": "Extract cohesive helper functions or replace nested branches with a dispatch map.",
                                    }
                                )
                        elif isinstance(node, ast.ClassDef):
                            symbols.append({"name": node.name, "kind": "class", "line": node.lineno})
                        elif isinstance(node, ast.Import):
                            for alias in node.names:
                                imports.append(alias.name)
                        elif isinstance(node, ast.ImportFrom) and node.module:
                            imports.append(node.module)
                        elif isinstance(node, ast.ExceptHandler):
                            if node.type is None or (isinstance(node.type, ast.Name) and node.type.id == "Exception"):
                                if len(node.body) == 1 and isinstance(node.body[0], ast.Pass):
                                    quality_issues.append(
                                        {
                                            "title": "Broad exception silently swallowed (`except Exception: pass`)",
                                            "kind": "code-smell",
                                            "severity": "high",
                                            "file": rel,
                                            "line": node.lineno,
                                            "metric": "silent catch",
                                            "debt_minutes": 45,
                                            "summary": "Swallowing broad exceptions masks transient failures and makes root cause investigation harder.",
                                            "suggestion": "Catch specific exception types and log structured context or re-raise.",
                                        }
                                    )
                except SyntaxError:
                    pass
            elif lang in ("typescript", "javascript"):
                for m in TS_FUNC_RE.finditer(content):
                    line_no = content.count("\n", 0, m.start()) + 1
                    symbols.append({"name": m.group(1), "kind": "function", "line": line_no})
                for m in TS_CLASS_RE.finditer(content):
                    line_no = content.count("\n", 0, m.start()) + 1
                    symbols.append({"name": m.group(1), "kind": "class", "line": line_no})
                for m in TS_IMPORT_RE.finditer(content):
                    imports.append(m.group(1))

            if loc > 450 and lang in ("python", "typescript", "javascript"):
                quality_issues.append(
                    {
                        "title": f"Large source file ({loc} lines)",
                        "kind": "code-smell",
                        "severity": "medium",
                        "file": rel,
                        "line": 1,
                        "metric": f"{loc} LOC",
                        "debt_minutes": 90,
                        "summary": "Oversized modules often mix unrelated responsibilities and accumulate regressions.",
                        "suggestion": "Split cohesive domain logic into smaller, focused modules.",
                    }
                )

            for imp in imports[:12]:
                edges.append({"source": rel, "target": imp})

            files_meta.append(
                {
                    "path": rel,
                    "language": lang,
                    "lines": loc,
                    "symbols": symbols[:30],
                    "imports": imports[:20],
                }
            )

    primary_language = max(lang_counts, key=lang_counts.get).capitalize() if lang_counts else "Unknown"
    avg_complexity = round(total_complexity / complex_functions, 2) if complex_functions else 0.0
    debt_hours = round(sum(q["debt_minutes"] for q in quality_issues) / 60.0, 1)

    return {
        "files_count": len(files_meta),
        "lines_of_code": total_loc,
        "primary_language": primary_language,
        "languages": lang_counts,
        "avg_complexity": avg_complexity,
        "tech_debt_hours": debt_hours,
        "files": files_meta,
        "edges": edges[:250],
        "quality_issues": quality_issues[:60],
    }
