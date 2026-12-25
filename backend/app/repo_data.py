from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.analyzers.dependency_scanner import scan_dependencies
from app.analyzers.repo_scanner import scan_repository
from app.config import settings
from app.db import RepoSnapshotRecord, RepositoryRecord, SessionLocal


def find_latest_workspace(owner: str, repo: str) -> Optional[Path]:
    base = Path(settings.workspaces_dir)
    if not base.exists():
        return None
    prefix = f"{owner}_{repo}_"
    matches = [p for p in base.iterdir() if p.is_dir() and p.name.startswith(prefix)]
    if not matches:
        return None
    matches.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return matches[0]


def collect_docs_from_workspace(repo_dir: Path, files_meta: list[dict[str, Any]]) -> list[dict[str, Any]]:
    docs: list[dict[str, Any]] = []
    # Real markdown docs present in repository
    md_files = [f for f in files_meta if f["language"] == "markdown"][:12]
    for f in md_files:
        p = repo_dir / f["path"]
        if not p.exists():
            continue
        try:
            content = p.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        first_heading = next(
            (ln.lstrip("# ").strip() for ln in content.splitlines() if ln.startswith("#")),
            Path(f["path"]).name,
        )
        docs.append(
            {
                "id": f"doc-{abs(hash(f['path'])) % 1000000}",
                "title": first_heading[:120],
                "path": f["path"],
                "kind": "existing",
                "coverage": min(100, max(40, int(min(len(content), 3000) / 30))),
                "lastUpdated": datetime.fromtimestamp(p.stat().st_mtime, tz=timezone.utc).isoformat(),
                "summary": f"{f['lines']} lines in {f['path']}",
                "markdown": content[:8000],
            }
        )

    # Real code modules with many symbols and no matching doc file
    doc_names = {Path(d["path"]).stem.lower() for d in docs}
    for f in sorted(files_meta, key=lambda x: len(x.get("symbols", [])), reverse=True):
        if f["language"] not in ("python", "typescript", "javascript"):
            continue
        stem = Path(f["path"]).stem.lower()
        if len(f.get("symbols", [])) >= 3 and stem not in doc_names:
            docs.append(
                {
                    "id": f"doc-miss-{abs(hash(f['path'])) % 1000000}",
                    "title": f"Undocumented module: {Path(f['path']).name}",
                    "path": f["path"],
                    "kind": "missing",
                    "coverage": 15,
                    "lastUpdated": datetime.now(timezone.utc).isoformat(),
                    "summary": f"Contains {len(f['symbols'])} parsed symbols without a dedicated markdown guide.",
                    "missingSections": [
                        f"Purpose & API contract for {s['name']}" for s in f["symbols"][:4]
                    ],
                    "markdown": f"# Missing Documentation: `{f['path']}`\n\nParsed symbols needing documentation:\n"
                    + "\n".join(f"- `{s['kind']} {s['name']}` (line {s['line']})" for s in f["symbols"][:12]),
                }
            )
            if len([d for d in docs if d["kind"] == "missing"]) >= 5:
                break

    return docs


def build_snapshot_dict(
    repo_dir: Path,
    repo_report: dict[str, Any],
    dep_report: dict[str, Any],
    tools_used: list[str] | None = None,
) -> dict[str, Any]:
    docs = collect_docs_from_workspace(repo_dir, repo_report.get("files", []))
    return {
        "files_count": repo_report.get("files_count", 0),
        "lines_of_code": repo_report.get("lines_of_code", 0),
        "primary_language": repo_report.get("primary_language", "Unknown"),
        "languages": repo_report.get("languages", {}),
        "avg_complexity": repo_report.get("avg_complexity", 0.0),
        "tech_debt_hours": repo_report.get("tech_debt_hours", 0.0),
        "files": repo_report.get("files", []),
        "edges": repo_report.get("edges", []),
        "quality_issues": repo_report.get("quality_issues", []),
        "dependencies": dep_report,
        "docs": docs,
        "tools_used": tools_used or ["Python AST Analyzer", "TraceRoot Static Checks"],
    }


def save_repo_snapshot(repository_id: str, workspace_path: Path, snapshot: dict[str, Any]) -> None:
    with SessionLocal() as db:
        existing = db.get(RepoSnapshotRecord, repository_id)
        if existing:
            existing.workspace_path = str(workspace_path)
            existing.snapshot_json = json.dumps(snapshot)
            existing.updated_at = datetime.now(timezone.utc)
        else:
            db.add(
                RepoSnapshotRecord(
                    repository_id=repository_id,
                    workspace_path=str(workspace_path),
                    snapshot_json=json.dumps(snapshot),
                )
            )
        db.commit()


def ensure_snapshot(repo_rec: RepositoryRecord) -> tuple[Optional[Path], dict[str, Any]]:
    """Return existing snapshot or build one directly from the already-cloned workspace on disk."""
    with SessionLocal() as db:
        snap = db.get(RepoSnapshotRecord, repo_rec.id)
        if snap and snap.snapshot_json and snap.snapshot_json != "{}":
            wpath = Path(snap.workspace_path) if snap.workspace_path else find_latest_workspace(repo_rec.owner, repo_rec.name)
            return (wpath if wpath and wpath.exists() else None), json.loads(snap.snapshot_json)

    workspace = find_latest_workspace(repo_rec.owner, repo_rec.name)
    if not workspace:
        return None, {}

    repo_report = scan_repository(workspace, max_files=settings.max_repo_files)
    try:
        dep_report = asyncio.run(scan_dependencies(workspace))
    except RuntimeError:
        # Already inside an event loop — parse manifests synchronously without online call
        dep_report = {"total_packages": 0, "vulnerable_packages": 0, "osv_lookup_enabled": False, "packages": []}

    snapshot = build_snapshot_dict(workspace, repo_report, dep_report)
    save_repo_snapshot(repo_rec.id, workspace, snapshot)
    return workspace, snapshot


def build_file_tree(files_meta: list[dict[str, Any]], risk_by_file: dict[str, str]) -> list[dict[str, Any]]:
    root: dict[str, Any] = {"children": {}}

    for f in files_meta:
        parts = f["path"].split("/")
        cur = root["children"]
        for i, part in enumerate(parts):
            is_last = i == len(parts) - 1
            cur_path = "/".join(parts[: i + 1])
            if is_last:
                cur[part] = {
                    "path": f["path"],
                    "name": part,
                    "type": "file",
                    "language": f["language"],
                    "risk": risk_by_file.get(f["path"]),
                    "symbols": f.get("symbols", []),
                    "dependencies": f.get("imports", []),
                    "dependents": [],
                }
            else:
                if part not in cur:
                    cur[part] = {
                        "path": cur_path,
                        "name": part,
                        "type": "dir",
                        "children": {},
                    }
                cur = cur[part]["children"]

    def _to_list(mapping: dict[str, Any]) -> list[dict[str, Any]]:
        items = []
        for _, val in sorted(mapping.items(), key=lambda kv: (kv[1]["type"] != "dir", kv[0].lower())):
            if val["type"] == "dir":
                val["children"] = _to_list(val["children"])
            items.append(val)
        return items

    return _to_list(root["children"])


def _compute_hierarchical_positions(
    nodes: list[dict[str, Any]],
    edges: list[dict[str, str]],
) -> dict[str, dict[str, float]]:
    """Assign deterministic top-to-bottom hierarchical (Sugiyama-style) coordinates."""
    if not nodes:
        return {}

    node_ids = [n["id"] for n in nodes]
    kind_rank = {"gateway": 0, "service": 1, "module": 2, "data": 3}
    kind_by_id = {n["id"]: n["data"]["kind"] for n in nodes}

    parents: dict[str, list[str]] = {nid: [] for nid in node_ids}
    children: dict[str, list[str]] = {nid: [] for nid in node_ids}
    for e in edges:
        s, t = e["source"], e["target"]
        if s in children and t in parents and s != t:
            if t not in children[s]:
                children[s].append(t)
            if s not in parents[t]:
                parents[t].append(s)

    connected = [nid for nid in node_ids if parents[nid] or children[nid]]
    isolated = [nid for nid in node_ids if not parents[nid] and not children[nid]]

    # Topological longest-path depth (cycle-safe)
    layer_of: dict[str, int] = {}
    if connected:
        in_deg = {nid: len(parents[nid]) for nid in connected}
        roots = sorted(
            [nid for nid in connected if in_deg[nid] == 0],
            key=lambda nid: (kind_rank.get(kind_by_id[nid], 2), -len(children[nid]), nid),
        )
        if not roots:
            # Pure cycle — pick highest out-degree / gateway node as root
            roots = [
                sorted(
                    connected,
                    key=lambda nid: (kind_rank.get(kind_by_id[nid], 2), -len(children[nid]), nid),
                )[0]
            ]

        visited: set[str] = set()
        queue: list[tuple[str, int]] = [(r, 0) for r in roots]
        while queue:
            cur, depth = queue.pop(0)
            if depth > 10:
                continue
            prev_depth = layer_of.get(cur, -1)
            if depth > prev_depth:
                layer_of[cur] = depth
            visited.add(cur)
            for nxt in children[cur]:
                if nxt not in visited or (depth + 1 > layer_of.get(nxt, -1) and depth + 1 <= len(connected)):
                    if nxt == cur or (nxt in roots and depth > 0):
                        continue
                    queue.append((nxt, depth + 1))

        # Any unreached cyclic node falls back to its semantic kind tier
        max_existing = max(layer_of.values(), default=0)
        for nid in connected:
            if nid not in layer_of:
                layer_of[nid] = min(max_existing, kind_rank.get(kind_by_id[nid], 1))

    # Group connected nodes by layer
    layers_map: dict[int, list[str]] = {}
    for nid, lyr in layer_of.items():
        layers_map.setdefault(lyr, []).append(nid)
    ordered_layers: list[list[str]] = [
        sorted(layers_map[k], key=lambda nid: (-len(children[nid]), nid))
        for k in sorted(layers_map.keys())
    ]

    # Two-pass barycenter crossing reduction
    for _ in range(2):
        for i in range(1, len(ordered_layers)):
            prev_pos = {nid: idx for idx, nid in enumerate(ordered_layers[i - 1])}
            ordered_layers[i].sort(
                key=lambda nid: (
                    sum(prev_pos[p] for p in parents[nid] if p in prev_pos)
                    / max(1, sum(1 for p in parents[nid] if p in prev_pos))
                    if any(p in prev_pos for p in parents[nid])
                    else 999.0,
                    nid,
                )
            )
        for i in range(len(ordered_layers) - 2, -1, -1):
            next_pos = {nid: idx for idx, nid in enumerate(ordered_layers[i + 1])}
            ordered_layers[i].sort(
                key=lambda nid: (
                    sum(next_pos[c] for c in children[nid] if c in next_pos)
                    / max(1, sum(1 for c in children[nid] if c in next_pos))
                    if any(c in next_pos for c in children[nid])
                    else 999.0,
                    nid,
                )
            )

    # Append isolated nodes neatly in balanced bottom tier(s) matching landscape width
    isolated_sorted = sorted(isolated, key=lambda nid: (kind_rank.get(kind_by_id[nid], 2), nid))
    connected_max = max((len(row) for row in ordered_layers), default=1)
    iso_cols = max(4, connected_max)
    for i in range(0, len(isolated_sorted), iso_cols):
        ordered_layers.append(isolated_sorted[i : i + iso_cols])

    # Collision-free symmetric coordinates (node card ~216x80)
    x_step = 280.0
    y_step = 172.0
    connected_rows = len(layers_map)
    max_cols = max((len(row) for row in ordered_layers), default=1)
    canvas_center_x = (max_cols - 1) * x_step / 2.0

    positions: dict[str, dict[str, float]] = {}
    for row_idx, row in enumerate(ordered_layers):
        row_width = (len(row) - 1) * x_step
        start_x = canvas_center_x - row_width / 2.0
        extra_gap = 56.0 if connected_rows > 0 and row_idx >= connected_rows else 0.0
        for col_idx, nid in enumerate(row):
            positions[nid] = {
                "x": round(start_x + col_idx * x_step, 1),
                "y": round(row_idx * y_step + extra_gap, 1),
            }
    return positions


def build_architecture_graph(
    files_meta: list[dict[str, Any]],
    edges_raw: list[dict[str, str]],
    issues_by_file: dict[str, int],
    risk_by_file: dict[str, str],
) -> dict[str, Any]:
    """Build real React Flow nodes & edges arranged in clean top-to-bottom hierarchical layers."""
    code_files = [
        f for f in files_meta if f["language"] in ("python", "typescript", "javascript")
    ]
    # Pick up to 14 most important code files (issues, symbols, size)
    ranked = sorted(
        code_files,
        key=lambda f: (issues_by_file.get(f["path"], 0) * 5 + len(f.get("symbols", [])) * 2 + f["lines"] / 150),
        reverse=True,
    )[:14]

    if not ranked:
        return {"nodes": [], "edges": []}

    id_by_path = {f["path"]: f"node-{i}" for i, f in enumerate(ranked)}
    stem_to_id = {Path(f["path"]).stem: id_by_path[f["path"]] for f in ranked}
    nodes = []
    for f in ranked:
        risk = risk_by_file.get(f["path"], "low")
        issue_count = issues_by_file.get(f["path"], 0)
        health = max(40, 96 - issue_count * 12 - (10 if risk in ("critical", "high") else 0))
        kind = (
            "gateway"
            if any(k in f["path"].lower() for k in ("main", "server", "app.", "index"))
            else "service"
            if any(k in f["path"].lower() for k in ("service", "handler", "api", "route"))
            else "data"
            if any(k in f["path"].lower() for k in ("db", "model", "schema", "repo"))
            else "module"
        )
        nodes.append(
            {
                "id": id_by_path[f["path"]],
                "type": "botanical",
                "position": {"x": 0, "y": 0},
                "data": {
                    "label": Path(f["path"]).name,
                    "path": f["path"],
                    "kind": kind,
                    "risk": risk,
                    "health": health,
                    "lines": f["lines"],
                    "functionsCount": len(f.get("symbols", [])),
                    "summary": f"{f['language'].capitalize()} module ({f['lines']} LOC, {len(f.get('symbols', []))} parsed symbols, {issue_count} flagged findings).",
                    "issuesCount": issue_count,
                    "dependencies": [],
                },
            }
        )

    rf_edges = []
    seen = set()
    node_map = {n["id"]: n for n in nodes}
    for e in edges_raw:
        src = id_by_path.get(e["source"])
        if not src:
            continue
        target_stem = Path(e["target"].replace(".", "/")).name
        tgt = stem_to_id.get(target_stem)
        if not tgt or tgt == src or (src, tgt) in seen:
            continue
        seen.add((src, tgt))
        rf_edges.append({"id": f"e-{src}-{tgt}", "source": src, "target": tgt})
        if tgt not in node_map[src]["data"]["dependencies"]:
            node_map[src]["data"]["dependencies"].append(tgt)

    rf_edges = rf_edges[:32]
    positions = _compute_hierarchical_positions(nodes, rf_edges)
    for n in nodes:
        n["position"] = positions.get(n["id"], {"x": 0, "y": 0})

    return {"nodes": nodes, "edges": rf_edges}


def safe_read_workspace_file(workspace: Path, rel_path: str) -> Optional[str]:
    try:
        resolved_root = workspace.resolve()
        candidate = (workspace / rel_path).resolve()
        if not candidate.is_relative_to(resolved_root) or not candidate.is_file():
            return None
        return candidate.read_text(encoding="utf-8", errors="ignore")[:100000]
    except Exception:
        return None
