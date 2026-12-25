from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import httpx

from app.config import settings

REQ_LINE_RE = re.compile(r"^([A-Za-z0-9_.\-]+)\s*([=><!~]+)\s*([A-Za-z0-9_.\-]+)")


def _parse_requirements_txt(path: Path) -> list[dict[str, Any]]:
    deps: list[dict[str, Any]] = []
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        clean = line.split("#", 1)[0].strip()
        if not clean or clean.startswith("-"):
            continue
        m = REQ_LINE_RE.match(clean)
        if m:
            deps.append(
                {
                    "name": m.group(1),
                    "version": m.group(3),
                    "operator": m.group(2),
                    "ecosystem": "PyPI",
                    "source": path.name,
                }
            )
    return deps


def _parse_package_json(path: Path) -> list[dict[str, Any]]:
    deps: list[dict[str, Any]] = []
    try:
        data = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
    except json.JSONDecodeError:
        return deps
    for section in ("dependencies", "devDependencies"):
        for name, ver in (data.get(section) or {}).items():
            cleaned = str(ver).lstrip("^~>=< ")
            deps.append(
                {
                    "name": name,
                    "version": cleaned,
                    "operator": str(ver)[:1] if str(ver)[:1] in ("^", "~") else "==",
                    "ecosystem": "npm",
                    "source": path.name,
                }
            )
    return deps


async def _query_osv_batch(deps: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    if not settings.enable_online_osv_lookup or not deps:
        return {}
    queries = [
        {"package": {"name": d["name"], "ecosystem": d["ecosystem"]}, "version": d["version"]}
        for d in deps[:40]
        if d["version"] and d["version"][0].isdigit()
    ]
    if not queries:
        return {}
    results_map: dict[str, list[dict[str, Any]]] = {}
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post("https://api.osv.dev/v1/querybatch", json={"queries": queries})
            if resp.status_code != 200:
                return {}
            body = resp.json()
            for q, item in zip(queries, body.get("results", [])):
                vulns = item.get("vulns") or []
                if vulns:
                    key = f"{q['package']['ecosystem']}:{q['package']['name']}"
                    results_map[key] = [
                        {"id": v.get("id", "OSV-UNKNOWN"), "summary": v.get("summary") or "Advisory reported by OSV"}
                        for v in vulns[:5]
                    ]
    except Exception:
        return {}
    return results_map


async def scan_dependencies(repo_dir: Path) -> dict[str, Any]:
    deps: list[dict[str, Any]] = []
    req_file = repo_dir / "requirements.txt"
    if req_file.exists():
        deps.extend(_parse_requirements_txt(req_file))
    pkg_file = repo_dir / "package.json"
    if pkg_file.exists():
        deps.extend(_parse_package_json(pkg_file))

    osv_map = await _query_osv_batch(deps)
    vulnerable_count = 0
    for d in deps:
        key = f"{d['ecosystem']}:{d['name']}"
        vulns = osv_map.get(key, [])
        d["vulnerabilities"] = vulns
        if vulns:
            vulnerable_count += 1

    return {
        "total_packages": len(deps),
        "vulnerable_packages": vulnerable_count,
        "osv_lookup_enabled": settings.enable_online_osv_lookup,
        "packages": deps[:100],
    }
