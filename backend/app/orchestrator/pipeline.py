from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, TypedDict

from app.analyzers.dependency_scanner import scan_dependencies
from app.analyzers.repo_scanner import scan_repository
from app.analyzers.security_scanner import scan_security
from app.config import settings
from app.db import (
    FixProposalRecord,
    InvestigationRecord,
    RepositoryRecord,
    ScanJobRecord,
    SecurityFindingRecord,
    SessionLocal,
)
from app.github_client import clone_repository_shallow
from app.repo_data import build_snapshot_dict, save_repo_snapshot

try:
    from langgraph.graph import END, StateGraph
    LANGGRAPH_AVAILABLE = True
except Exception:
    LANGGRAPH_AVAILABLE = False


class ScanState(TypedDict, total=False):
    scan_id: str
    repository_id: str
    owner: str
    repo: str
    branch: str
    modules: list[str]
    access_token: str | None
    repo_dir: str
    repo_report: dict[str, Any]
    security_report: dict[str, Any]
    dependency_report: dict[str, Any]


def _append_log(scan_id: str, status: str, text: str, progress: int | None = None, job_status: str = "running") -> None:
    with SessionLocal() as db:
        job = db.get(ScanJobRecord, scan_id)
        if not job:
            return
        logs = json.loads(job.logs_json or "[]")
        logs.append(
            {
                "timestamp": datetime.now(timezone.utc).strftime("%H:%M:%S"),
                "status": status,
                "text": text,
            }
        )
        job.logs_json = json.dumps(logs)
        job.status = job_status
        if progress is not None:
            job.progress = progress
        db.commit()


async def run_scan_pipeline(
    scan_id: str,
    repository_id: str,
    owner: str,
    repo: str,
    branch: str,
    modules: list[str],
    access_token: str | None = None,
) -> None:
    """
    Execute the TraceRoot repository intelligence workflow using LangGraph
    when available, persisting real step logs and findings to the database.
    """
    workspace_dir = Path(settings.workspaces_dir) / f"{owner}_{repo}_{scan_id[:8]}"

    def step_clone(state: ScanState) -> ScanState:
        _append_log(scan_id, "RUNNING", f"Cloning {owner}/{repo}@{branch} (shallow depth=1)", 10)
        clone_repository_shallow(owner, repo, branch, workspace_dir, access_token=access_token)
        _append_log(scan_id, "OK", f"Repository checked out cleanly into isolated workspace", 22)
        return {**state, "repo_dir": str(workspace_dir)}

    def step_repo_scan(state: ScanState) -> ScanState:
        _append_log(scan_id, "RUNNING", "Parsing files, AST symbols, and dependency edges", 38)
        report = scan_repository(Path(state["repo_dir"]), max_files=settings.max_repo_files)
        _append_log(
            scan_id,
            "OK",
            f"Indexed {report['files_count']} files · {report['lines_of_code']:,} LOC · {len(report['quality_issues'])} quality signals",
            55,
        )
        return {**state, "repo_report": report}

    def step_security_scan(state: ScanState) -> ScanState:
        if "security-scan" not in state["modules"]:
            return {**state, "security_report": {"tools_used": [], "findings": []}}
        _append_log(scan_id, "RUNNING", "Running security static checks (Semgrep/Gitleaks if installed + built-in rules)", 68)
        sec = scan_security(Path(state["repo_dir"]), max_files=settings.max_repo_files)
        _append_log(
            scan_id,
            "OK",
            f"Security scan complete using {', '.join(sec['tools_used'])} · {len(sec['findings'])} findings",
            78,
        )
        return {**state, "security_report": sec}

    def step_dependency_scan(state: ScanState) -> ScanState:
        if "dependency-analysis" not in state["modules"]:
            return {**state, "dependency_report": {"total_packages": 0, "vulnerable_packages": 0, "packages": []}}
        _append_log(scan_id, "RUNNING", "Parsing manifests and querying OSV advisory database", 85)
        dep = asyncio.run(scan_dependencies(Path(state["repo_dir"])))
        _append_log(
            scan_id,
            "OK",
            f"Audited {dep['total_packages']} packages · {dep['vulnerable_packages']} with advisories",
            92,
        )
        return {**state, "dependency_report": dep}

    def step_consolidate(state: ScanState) -> ScanState:
        repo_rep = state.get("repo_report") or {}
        sec_rep = state.get("security_report") or {}
        dep_rep = state.get("dependency_report") or {}
        quality_issues = repo_rep.get("quality_issues", [])
        sec_findings = sec_rep.get("findings", [])

        # Persist complete real snapshot (files, AST symbols, edges, quality, deps, docs)
        if state.get("repo_dir"):
            snapshot = build_snapshot_dict(
                Path(state["repo_dir"]),
                repo_rep,
                dep_rep,
                tools_used=sec_rep.get("tools_used", []),
            )
            save_repo_snapshot(repository_id, Path(state["repo_dir"]), snapshot)

        crit_high_sec = sum(1 for f in sec_findings if f["severity"] in ("critical", "high"))
        penalty = min(45, crit_high_sec * 8 + len(quality_issues) * 2 + dep_rep.get("vulnerable_packages", 0) * 5)
        health_score = max(35, 96 - penalty)

        summary = {
            "health_score": health_score,
            "files_count": repo_rep.get("files_count", 0),
            "lines_of_code": repo_rep.get("lines_of_code", 0),
            "primary_language": repo_rep.get("primary_language", "Unknown"),
            "avg_complexity": repo_rep.get("avg_complexity", 0.0),
            "tech_debt_hours": repo_rep.get("tech_debt_hours", 0.0),
            "security_findings": len(sec_findings),
            "quality_issues": len(quality_issues),
            "dependencies_total": dep_rep.get("total_packages", 0),
            "dependencies_vulnerable": dep_rep.get("vulnerable_packages", 0),
            "tools_used": sec_rep.get("tools_used", []),
            "orchestrator": "LangGraph StateGraph" if LANGGRAPH_AVAILABLE else "Sequential Fallback",
        }

        with SessionLocal() as db:
            # Replace previous scan's duplicate open records for this repo (preserve approved/PR-opened fixes)
            db.query(InvestigationRecord).filter(
                InvestigationRecord.repository_id == repository_id
            ).delete(synchronize_session=False)
            db.query(SecurityFindingRecord).filter(
                SecurityFindingRecord.repository_id == repository_id
            ).delete(synchronize_session=False)
            db.query(FixProposalRecord).filter(
                FixProposalRecord.repository_id == repository_id,
                FixProposalRecord.status == "awaiting-review",
            ).delete(synchronize_session=False)

            written_sec = 0
            for sf in sec_findings:
                db.add(
                    SecurityFindingRecord(
                        id=f"sec-{uuid.uuid4().hex[:8]}",
                        repository_id=repository_id,
                        scan_id=scan_id,
                        title=sf["title"],
                        category=sf["category"],
                        severity=sf["severity"],
                        cwe=sf.get("cwe"),
                        file=sf["file"],
                        line=sf["line"],
                        tool=sf["tool"],
                        status="open",
                        description=sf["description"],
                        evidence=sf["evidence"],
                        remediation=sf["remediation"],
                    )
                )
                written_sec += 1

            written_inv = 0
            for qi in quality_issues:
                inv_id = f"inv-{uuid.uuid4().hex[:8]}"
                db.add(
                    InvestigationRecord(
                        id=inv_id,
                        repository_id=repository_id,
                        scan_id=scan_id,
                        title=qi["title"],
                        description=qi["summary"],
                        severity=qi["severity"],
                        status="root-found",
                        confidence=88,
                        file=qi["file"],
                        line=qi["line"],
                        category="bug" if qi["kind"] == "code-smell" else "performance",
                        root_cause=qi["summary"],
                        reproduction_command="",
                        suggested_remediation=qi["suggestion"],
                        assigned_agent="Quality Agent",
                        evidence_json=json.dumps(
                            [
                                {
                                    "id": f"ev-{uuid.uuid4().hex[:6]}",
                                    "stage": "root-cause",
                                    "label": qi["metric"],
                                    "file": qi["file"],
                                    "line": str(qi["line"]),
                                    "summary": qi["summary"],
                                    "snippet": f"{qi['file']}:{qi['line']} ({qi['metric']})",
                                    "tool": "Python AST Analyzer",
                                    "confidence": 88,
                                }
                            ]
                        ),
                    )
                )
                written_inv += 1

            for idx_sf, sf in enumerate(sec_findings):
                inv_id = f"inv-{uuid.uuid4().hex[:8]}"
                db.add(
                    InvestigationRecord(
                        id=inv_id,
                        repository_id=repository_id,
                        scan_id=scan_id,
                        title=sf["title"],
                        description=sf["description"],
                        severity=sf["severity"],
                        status="root-found",
                        confidence=90,
                        file=sf["file"],
                        line=sf["line"],
                        category="security",
                        root_cause=sf["description"],
                        reproduction_command="",
                        suggested_remediation=sf["remediation"],
                        assigned_agent="Security Agent",
                        evidence_json=json.dumps(
                            [
                                {
                                    "id": f"ev-{uuid.uuid4().hex[:6]}",
                                    "stage": "root-cause",
                                    "label": sf["tool"],
                                    "file": sf["file"],
                                    "line": str(sf["line"]),
                                    "summary": sf["description"],
                                    "snippet": sf["evidence"],
                                    "tool": sf["tool"],
                                    "confidence": 90,
                                }
                            ]
                        ),
                    )
                )
                written_inv += 1
                if idx_sf == 0:
                    db.add(
                        FixProposalRecord(
                            id=f"fix-{uuid.uuid4().hex[:8]}",
                            repository_id=repository_id,
                            investigation_id=inv_id,
                            title=f"Remediate: {sf['title']}",
                            file=sf["file"],
                            status="awaiting-review",
                            summary=sf["remediation"],
                            original_code=sf["evidence"],
                            proposed_code="# Click 'Generate fix & tests' on the linked investigation to prepare a Gemini patch.",
                        )
                    )

            repo_rec = db.get(RepositoryRecord, repository_id)
            if repo_rec:
                repo_rec.health_score = health_score
                repo_rec.files_count = summary["files_count"]
                repo_rec.lines_of_code = summary["lines_of_code"]
                repo_rec.language = summary["primary_language"]
                repo_rec.open_issues = written_inv
                repo_rec.security_findings = written_sec
                repo_rec.tech_debt_hours = summary["tech_debt_hours"]
                repo_rec.last_scan_at = datetime.now(timezone.utc)

            job = db.get(ScanJobRecord, scan_id)
            if job:
                job.summary_json = json.dumps(summary)
                job.progress = 100
                job.status = "completed"
                job.completed_at = datetime.now(timezone.utc)
            db.commit()

        _append_log(scan_id, "OK", f"Analysis complete · Health score {health_score}/100", 100, job_status="completed")
        return state

    try:
        initial: ScanState = {
            "scan_id": scan_id,
            "repository_id": repository_id,
            "owner": owner,
            "repo": repo,
            "branch": branch,
            "modules": modules,
            "access_token": access_token,
        }

        def _execute() -> None:
            if LANGGRAPH_AVAILABLE:
                g = StateGraph(ScanState)
                g.add_node("clone", step_clone)
                g.add_node("repo_scan", step_repo_scan)
                g.add_node("security_scan", step_security_scan)
                g.add_node("dependency_scan", step_dependency_scan)
                g.add_node("consolidate", step_consolidate)
                g.set_entry_point("clone")
                g.add_edge("clone", "repo_scan")
                g.add_edge("repo_scan", "security_scan")
                g.add_edge("security_scan", "dependency_scan")
                g.add_edge("dependency_scan", "consolidate")
                g.add_edge("consolidate", END)
                app = g.compile()
                app.invoke(initial)
            else:
                s = step_clone(initial)
                s = step_repo_scan(s)
                s = step_security_scan(s)
                s = step_dependency_scan(s)
                step_consolidate(s)

        await asyncio.to_thread(_execute)
    except Exception as exc:
        with SessionLocal() as db:
            job = db.get(ScanJobRecord, scan_id)
            if job:
                job.status = "failed"
                job.error = str(exc)[:500]
                job.completed_at = datetime.now(timezone.utc)
                db.commit()
        _append_log(scan_id, "ERR", f"Scan failed: {str(exc)[:240]}", None, job_status="failed")
