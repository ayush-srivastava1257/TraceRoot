from __future__ import annotations

import json
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import (
    FixProposalRecord,
    InvestigationRecord,
    MemoryRecord,
    RepoSnapshotRecord,
    RepositoryRecord,
    ScanJobRecord,
    SecurityFindingRecord,
    UserSessionRecord,
    get_db,
    init_db,
)
from app.github_client import (
    build_authorize_url,
    create_github_pull_request,
    exchange_code_for_token,
    fetch_github_user,
    fetch_pull_request_detail_and_files,
    fetch_repository_branches,
    fetch_repository_commits,
    fetch_repository_meta,
    fetch_repository_pulls,
    fetch_repository_workflow_runs,
    fetch_user_repositories,
    parse_github_url,
)
from app.llm_client import (
    LLMError,
    generate_json,
    generate_text,
    get_effective_model,
    slice_code_window,
)
from app.orchestrator.pipeline import LANGGRAPH_AVAILABLE, run_scan_pipeline
from app.repo_data import (
    build_architecture_graph,
    build_file_tree,
    ensure_snapshot,
    safe_read_workspace_file,
)
from app.sandbox import is_docker_available
from app.security import (
    OAUTH_STATE_COOKIE_NAME,
    SESSION_COOKIE_NAME,
    decrypt_secret,
    encrypt_secret,
    sign_oauth_state,
    sign_session,
    verify_oauth_state,
    verify_session,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="TraceRoot API",
    version="1.0.0",
    description="Autonomous AI software engineering intelligence backend (FastAPI + LangGraph + GitHub OAuth).",
    lifespan=lifespan,
)

_cors_origins = [settings.frontend_url.rstrip("/")]
if settings.environment != "production":
    _cors_origins.extend(["http://localhost:3000", "http://127.0.0.1:3000"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(_cors_origins)),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


def _get_current_session(request: Request, db: Session = Depends(get_db)) -> Optional[UserSessionRecord]:
    cookie = request.cookies.get(SESSION_COOKIE_NAME)
    if not cookie:
        return None
    payload = verify_session(cookie)
    if not payload or "sid" not in payload:
        return None
    return db.get(UserSessionRecord, payload["sid"])


# ---------------------------------------------------------------------------
# Health & Capabilities
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "traceroot-backend",
        "environment": settings.environment,
        "database": "postgresql" if settings.database_url.startswith("postgres") else "sqlite",
        "langgraph_available": LANGGRAPH_AVAILABLE,
        "github_oauth_configured": settings.github_oauth_configured,
        "docker_sandbox_available": is_docker_available(),
        "llm_configured": settings.llm_configured,
        "llm_provider": settings.llm_provider,
        "llm_model": get_effective_model() if settings.llm_configured and settings.llm_provider == "gemini" else "",
    }


# ---------------------------------------------------------------------------
# Phase B — GitHub OAuth & Session Endpoints (Tokens stay strictly server-side)
# ---------------------------------------------------------------------------

@app.get("/v1/auth/me")
def auth_me(session: Optional[UserSessionRecord] = Depends(_get_current_session)):
    if not session:
        return {
            "authenticated": False,
            "github_oauth_configured": settings.github_oauth_configured,
            "user": None,
        }
    return {
        "authenticated": True,
        "github_oauth_configured": settings.github_oauth_configured,
        "user": {
            "login": session.login,
            "name": session.name,
            "email": session.email,
            "avatar_url": session.avatar_url,
            "scope": session.scope,
        },
    }


@app.get("/v1/auth/github/login")
def github_login():
    if not settings.github_oauth_configured:
        raise HTTPException(
            status_code=503,
            detail=(
                "GitHub OAuth is not configured on the backend yet. "
                "Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to backend/.env."
            ),
        )
    state = secrets.token_urlsafe(24)
    authorize_url = build_authorize_url(state)
    resp = RedirectResponse(url=authorize_url, status_code=302)
    resp.set_cookie(
        key=OAUTH_STATE_COOKIE_NAME,
        value=sign_oauth_state(state),
        httponly=True,
        samesite="lax",
        secure=settings.environment == "production",
        max_age=600,
    )
    return resp


@app.get("/v1/auth/github/callback")
async def github_callback(
    request: Request,
    code: str,
    state: str,
    db: Session = Depends(get_db),
):
    if not settings.github_oauth_configured:
        raise HTTPException(status_code=503, detail="GitHub OAuth not configured.")

    cookie_state = request.cookies.get(OAUTH_STATE_COOKIE_NAME)
    expected_state = verify_oauth_state(cookie_state) if cookie_state else None
    if not expected_state or not secrets.compare_digest(expected_state, state):
        raise HTTPException(status_code=400, detail="Invalid or expired OAuth state.")

    token_data = await exchange_code_for_token(code)
    access_token = token_data.get("access_token")
    if not access_token:
        raise HTTPException(status_code=400, detail="GitHub did not return an access token.")

    gh_user = await fetch_github_user(access_token)
    sid = f"sess-{uuid.uuid4().hex}"
    record = UserSessionRecord(
        id=sid,
        github_id=str(gh_user["id"]),
        login=gh_user["login"],
        name=gh_user.get("name") or gh_user["login"],
        email=gh_user.get("email") or "",
        avatar_url=gh_user.get("avatar_url") or "",
        encrypted_access_token=encrypt_secret(access_token),
        scope=token_data.get("scope", ""),
    )
    db.add(record)
    db.commit()

    is_prod = settings.environment == "production"
    resp = RedirectResponse(url=f"{settings.frontend_url.rstrip('/')}/onboarding?connected=github", status_code=302)
    resp.delete_cookie(OAUTH_STATE_COOKIE_NAME)
    resp.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=sign_session({"sid": sid, "login": gh_user["login"]}),
        httponly=True,
        # Cross-site frontend (Vercel) -> backend (Render/Railway) requires SameSite=None + Secure in prod
        samesite="none" if is_prod else "lax",
        secure=is_prod,
        max_age=60 * 60 * 24 * 7,
    )
    return resp


@app.post("/v1/auth/logout")
def logout(
    response: Response,
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
    db: Session = Depends(get_db),
):
    if session:
        db.delete(session)
        db.commit()
    is_prod = settings.environment == "production"
    response.delete_cookie(
        SESSION_COOKIE_NAME,
        httponly=True,
        samesite="none" if is_prod else "lax",
        secure=is_prod,
    )
    return {"ok": True}


# ---------------------------------------------------------------------------
# GitHub Repository Browsing & Branch Inspection
# ---------------------------------------------------------------------------

@app.get("/v1/github/repositories")
async def list_github_repos(session: Optional[UserSessionRecord] = Depends(_get_current_session)):
    if not session:
        raise HTTPException(status_code=401, detail="Sign in with GitHub to list private and personal repositories.")
    token = decrypt_secret(session.encrypted_access_token)
    if not token:
        raise HTTPException(status_code=401, detail="Stored GitHub session could not be decrypted. Please sign in again.")
    repos = await fetch_user_repositories(token)
    return [
        {
            "id": str(r["id"]),
            "name": r["name"],
            "fullName": r["full_name"],
            "owner": r["owner"]["login"],
            "description": r.get("description") or "",
            "language": r.get("language") or "Unknown",
            "defaultBranch": r.get("default_branch") or "main",
            "visibility": "private" if r.get("private") else "public",
            "lastUpdated": r.get("updated_at") or "",
            "url": r["html_url"],
        }
        for r in repos
    ]


@app.get("/v1/github/branches")
async def list_github_branches(
    owner: str,
    repo: str,
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        branches = await fetch_repository_branches(owner, repo, access_token=token)
        return {"owner": owner, "repo": repo, "branches": branches}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Unable to load branches: {str(exc)[:180]}")


class VerifyPublicRepoRequest(BaseModel):
    repositoryUrl: str


@app.post("/v1/github/verify-public")
async def verify_public_repository(
    body: VerifyPublicRepoRequest,
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    try:
        owner, repo = parse_github_url(body.repositoryUrl)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))

    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        meta = await fetch_repository_meta(owner, repo, access_token=token)
    except Exception as exc:
        msg = str(exc)
        if "404" in msg:
            raise HTTPException(
                status_code=404,
                detail="Repository not found on GitHub or it is private. Sign in with GitHub for private repos.",
            )
        if "403" in msg:
            raise HTTPException(
                status_code=403,
                detail="GitHub API rate limit reached. Sign in with GitHub or try again shortly.",
            )
        raise HTTPException(status_code=400, detail="Could not reach GitHub to verify that repository URL.")

    if meta.get("private") and not token:
        raise HTTPException(status_code=403, detail="This repository is private. Please sign in with GitHub.")

    try:
        branches = await fetch_repository_branches(owner, repo, access_token=token)
    except Exception:
        branches = [meta.get("default_branch") or "main"]

    default_branch = meta.get("default_branch") or (branches[0] if branches else "main")
    if default_branch not in branches:
        branches.insert(0, default_branch)

    return {
        "id": str(meta["id"]),
        "name": meta["name"],
        "fullName": meta["full_name"],
        "owner": meta["owner"]["login"],
        "description": meta.get("description") or "",
        "language": meta.get("language") or "Unknown",
        "defaultBranch": default_branch,
        "branches": branches,
        "visibility": "private" if meta.get("private") else "public",
        "lastUpdated": meta.get("updated_at") or meta.get("pushed_at") or "",
        "url": meta["html_url"],
        "stars": meta.get("stargazers_count", 0),
    }


# ---------------------------------------------------------------------------
# Analyzed Repositories & Scans (Phase A)
# ---------------------------------------------------------------------------

class CreateScanRequest(BaseModel):
    repositoryUrl: str = Field(..., description="https://github.com/owner/repo")
    branch: str = Field(default="main")
    modules: list[str] = Field(default_factory=lambda: ["repository-scan", "security-scan", "code-quality", "dependency-analysis"])


def _serialize_repo(r: RepositoryRecord, db: Optional[Session] = None) -> dict[str, Any]:
    scans: list[dict[str, Any]] = []
    open_issues = r.open_issues
    sec_findings = r.security_findings
    if db is not None:
        # Single source of truth: live counts directly from persisted finding tables
        open_issues = len(db.scalars(select(InvestigationRecord.id).where(InvestigationRecord.repository_id == r.id)).all())
        sec_findings = len(db.scalars(select(SecurityFindingRecord.id).where(SecurityFindingRecord.repository_id == r.id)).all())
        jobs = db.scalars(
            select(ScanJobRecord)
            .where(ScanJobRecord.repository_id == r.id)
            .order_by(desc(ScanJobRecord.created_at))
            .limit(10)
        ).all()
        for j in jobs:
            summary = json.loads(j.summary_json or "{}")
            scans.append(
                {
                    "id": j.id,
                    "date": j.created_at.isoformat(),
                    "commitSha": j.branch,
                    "healthScore": int(summary.get("health_score", r.health_score)),
                    "durationSec": (
                        max(1, int((j.completed_at - j.created_at).total_seconds()))
                        if j.completed_at
                        else 0
                    ),
                    "findingsDelta": 0,
                    "status": "completed" if j.status == "completed" else "partial",
                }
            )
    return {
        "id": r.id,
        "name": r.name,
        "fullName": r.full_name,
        "owner": r.owner,
        "description": r.description or f"Connected GitHub repository {r.full_name}.",
        "language": r.language,
        "defaultBranch": r.default_branch,
        "branches": [r.default_branch],
        "visibility": r.visibility,
        "lastUpdated": r.last_scan_at.isoformat() if r.last_scan_at else r.created_at.isoformat(),
        "lastScanAt": r.last_scan_at.isoformat() if r.last_scan_at else r.created_at.isoformat(),
        "healthScore": r.health_score,
        "filesCount": r.files_count,
        "linesOfCode": r.lines_of_code,
        "openIssues": open_issues,
        "securityFindings": sec_findings,
        "techDebtHours": r.tech_debt_hours,
        "testCoverage": 0,
        "mode": "connected",
        "healthBreakdown": {
            "codeQuality": max(35, r.health_score - 2),
            "security": max(30, 96 - sec_findings * 8),
            "dependencies": max(40, r.health_score),
            "maintainability": max(35, r.health_score + 1),
            "testCoverage": 0,
        },
        "scanHistory": scans,
    }


@app.get("/v1/repositories")
def list_repositories(db: Session = Depends(get_db)):
    rows = db.scalars(select(RepositoryRecord).order_by(desc(RepositoryRecord.created_at))).all()
    return [_serialize_repo(r, db) for r in rows]


def _get_repo_or_404(repo_id: str, db: Session) -> RepositoryRecord:
    repo = db.get(RepositoryRecord, repo_id)
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    return repo


def _risk_maps(repo_id: str, db: Session) -> tuple[dict[str, int], dict[str, str]]:
    order = {"info": 1, "low": 2, "medium": 3, "high": 4, "critical": 5}
    counts: dict[str, int] = {}
    risks: dict[str, str] = {}
    for inv in db.scalars(select(InvestigationRecord).where(InvestigationRecord.repository_id == repo_id)).all():
        counts[inv.file] = counts.get(inv.file, 0) + 1
        cur = risks.get(inv.file, "low")
        if order.get(inv.severity, 1) > order.get(cur, 1):
            risks[inv.file] = inv.severity
    for sf in db.scalars(select(SecurityFindingRecord).where(SecurityFindingRecord.repository_id == repo_id)).all():
        counts[sf.file] = counts.get(sf.file, 0) + 1
        cur = risks.get(sf.file, "low")
        if order.get(sf.severity, 1) > order.get(cur, 1):
            risks[sf.file] = sf.severity
    return counts, risks


@app.get("/v1/repositories/{repo_id}/files")
def get_repository_files(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    _, snap = ensure_snapshot(repo)
    _, risks = _risk_maps(repo_id, db)
    files_meta = snap.get("files", [])
    return {
        "repository": repo.full_name,
        "tree": build_file_tree(files_meta, risks),
        "totalFiles": len(files_meta),
    }


@app.get("/v1/repositories/{repo_id}/file")
def get_repository_file_content(repo_id: str, path: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    workspace, _ = ensure_snapshot(repo)
    if not workspace:
        raise HTTPException(status_code=404, detail="Repository workspace not found on disk. Trigger a rescan.")
    content = safe_read_workspace_file(workspace, path)
    if content is None:
        raise HTTPException(status_code=404, detail="File not found in workspace.")
    return {"path": path, "content": content}


@app.get("/v1/repositories/{repo_id}/architecture")
def get_repository_architecture(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    _, snap = ensure_snapshot(repo)
    counts, risks = _risk_maps(repo_id, db)
    return build_architecture_graph(snap.get("files", []), snap.get("edges", []), counts, risks)


@app.get("/v1/repositories/{repo_id}/quality")
def get_repository_quality(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    _, snap = ensure_snapshot(repo)
    issues = snap.get("quality_issues", [])
    jobs = db.scalars(
        select(ScanJobRecord)
        .where(ScanJobRecord.repository_id == repo_id, ScanJobRecord.status == "completed")
        .order_by(ScanJobRecord.created_at)
    ).all()
    trends = []
    for idx, j in enumerate(jobs):
        s = json.loads(j.summary_json or "{}")
        trends.append(
            {
                "week": j.created_at.strftime("%b %d"),
                "maintainability": int(s.get("health_score", repo.health_score)),
                "complexity": float(s.get("avg_complexity", snap.get("avg_complexity", 0))),
                "coverage": 0,
                "debt": float(s.get("tech_debt_hours", snap.get("tech_debt_hours", 0))),
            }
        )
    formatted_issues = [
        {
            "id": f"q-{i+1}",
            "title": q["title"],
            "kind": q["kind"],
            "severity": q["severity"],
            "file": q["file"],
            "line": q["line"],
            "metricLabel": q["metric"],
            "debtMinutes": q["debt_minutes"],
            "summary": q["summary"],
            "suggestion": q["suggestion"],
        }
        for i, q in enumerate(issues)
    ]
    return {
        "maintainability": repo.health_score,
        "avgComplexity": snap.get("avg_complexity", 0.0),
        "techDebtHours": repo.tech_debt_hours,
        "languages": snap.get("languages", {}),
        "trends": trends,
        "issues": formatted_issues,
    }


@app.get("/v1/repositories/{repo_id}/dependencies")
def get_repository_dependencies(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    _, snap = ensure_snapshot(repo)
    dep_data = snap.get("dependencies", {})
    packages = dep_data.get("packages", [])
    return {
        "totalPackages": dep_data.get("total_packages", len(packages)),
        "vulnerablePackages": dep_data.get("vulnerable_packages", 0),
        "packages": [
            {
                "id": f"dep-{i+1}",
                "name": p["name"],
                "ecosystem": "Python" if p.get("ecosystem") == "PyPI" else "Node",
                "currentVersion": p["version"],
                "latestVersion": p["version"],
                "isOutdated": False,
                "isAbandoned": False,
                "vulnerabilities": [
                    {"id": v["id"], "severity": "high", "summary": v["summary"], "fixedIn": "Check advisory"}
                    for v in p.get("vulnerabilities", [])
                ],
                "breakingRisk": "medium" if p.get("vulnerabilities") else "none",
                "upgradeNote": f"Parsed from {p.get('source', 'manifest')}",
                "usedBy": [p.get("source", "manifest")],
                "license": "—",
            }
            for i, p in enumerate(packages)
        ],
    }


@app.get("/v1/repositories/{repo_id}/docs")
def get_repository_docs(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    _, snap = ensure_snapshot(repo)
    return {"docs": snap.get("docs", [])}


@app.get("/v1/repositories/{repo_id}/commits")
async def get_repository_commits(
    repo_id: str,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    repo = _get_repo_or_404(repo_id, db)
    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        commits = await fetch_repository_commits(repo.owner, repo.name, repo.default_branch, access_token=token)
        return [
            {
                "id": c["sha"][:7],
                "type": "commit",
                "title": (c.get("commit", {}).get("message") or "").splitlines()[0][:120],
                "meta": f"{c['sha'][:7]} · {c.get('commit', {}).get('author', {}).get('name', 'unknown')}",
                "timestamp": c.get("commit", {}).get("author", {}).get("date") or "",
                "href": "/app/history",
            }
            for c in commits
        ]
    except Exception:
        return []


@app.get("/v1/repositories/{repo_id}/pull-requests")
async def get_repository_pull_requests(
    repo_id: str,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    repo = _get_repo_or_404(repo_id, db)
    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        prs = await fetch_repository_pulls(repo.owner, repo.name, access_token=token)
        return [
            {
                "id": f"pr-{p['number']}",
                "number": p["number"],
                "title": p["title"],
                "author": p.get("user", {}).get("login", "unknown"),
                "branch": p.get("head", {}).get("ref", ""),
                "baseBranch": p.get("base", {}).get("ref", "main"),
                "status": "draft" if p.get("draft") else ("approved" if p.get("merged_at") else "open"),
                "riskLevel": "medium" if p.get("state") == "open" else "low",
                "createdAt": p.get("created_at", ""),
                "filesChanged": 0,
                "additions": 0,
                "deletions": 0,
                "aiSummary": p.get("body") or "Live pull request fetched from GitHub REST API.",
                "potentialBugs": [],
                "missingTests": [],
                "suggestedImprovements": [],
                "htmlUrl": p.get("html_url", ""),
            }
            for p in prs
        ]
    except Exception:
        return []


@app.get("/v1/repositories/{repo_id}/cicd")
async def get_repository_cicd(
    repo_id: str,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    repo = _get_repo_or_404(repo_id, db)
    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        runs = await fetch_repository_workflow_runs(repo.owner, repo.name, access_token=token)
        return [
            {
                "id": f"ci-{r['id']}",
                "workflowName": r.get("name") or "GitHub Actions",
                "branch": r.get("head_branch") or repo.default_branch,
                "commitSha": (r.get("head_sha") or "")[:7],
                "commitMessage": (r.get("display_title") or r.get("name") or "")[:120],
                "author": r.get("actor", {}).get("login", "github-actions"),
                "status": (
                    "passed"
                    if r.get("conclusion") == "success"
                    else "failed"
                    if r.get("conclusion") in ("failure", "timed_out", "cancelled")
                    else "running"
                ),
                "durationSec": 0,
                "triggeredAt": r.get("created_at") or "",
                "failureSummary": (
                    f"Workflow concluded with `{r.get('conclusion')}`. Open run on GitHub for full step logs."
                    if r.get("conclusion") and r.get("conclusion") != "success"
                    else None
                ),
                "logs": [f"Run URL: {r.get('html_url', '')}", f"Event: {r.get('event', '')}", f"Status: {r.get('status', '')} / {r.get('conclusion', '')}"],
                "suspectedFiles": [],
                "suggestedRemediation": "Review failing workflow step logs directly in GitHub Actions.",
            }
            for r in runs
        ]
    except Exception:
        return []


@app.get("/v1/repositories/{repo_id}/agents")
def get_repository_agents(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    job = db.scalar(
        select(ScanJobRecord)
        .where(ScanJobRecord.repository_id == repo_id)
        .order_by(desc(ScanJobRecord.created_at))
    )
    logs = json.loads(job.logs_json or "[]") if job else []
    summary = json.loads(job.summary_json or "{}") if job else {}
    inv_count = len(db.scalars(select(InvestigationRecord).where(InvestigationRecord.repository_id == repo_id)).all())
    sec_count = len(db.scalars(select(SecurityFindingRecord).where(SecurityFindingRecord.repository_id == repo_id)).all())
    trace = [
        {"timestamp": l.get("timestamp", "00:00:00"), "level": "RUN" if l.get("status") == "RUNNING" else "WARN" if l.get("status") == "ERR" else "OK", "message": l.get("text", "")}
        for l in logs
    ]
    dur = max(1, int((job.completed_at - job.created_at).total_seconds())) if job and job.completed_at else 0
    done = job.status == "completed" if job else False
    return [
        {
            "id": "ag-orchestrator",
            "name": "Orchestrator Agent",
            "role": f"{summary.get('orchestrator', 'LangGraph StateGraph')} coordinating real scan nodes",
            "status": "completed" if done else "active",
            "objective": f"Analyze {repo.full_name}@{job.branch if job else repo.default_branch}",
            "currentTask": f"Completed scan with health {repo.health_score}/100" if done else "Executing scan pipeline",
            "progress": job.progress if job else 0,
            "durationSec": dur,
            "tools": ["LangGraph", "Git Clone", "SQLite"],
            "findingsCount": inv_count + sec_count,
            "emblem": "cone",
            "trace": trace or [{"timestamp": "—", "level": "NOTE", "message": "No scan logs yet."}],
        },
        {
            "id": "ag-repo",
            "name": "Repository Agent",
            "role": "Indexes real files, symbols, and imports via AST parsing",
            "status": "completed" if done else "waiting",
            "objective": "Map file structure and AST symbols",
            "currentTask": f"Indexed {repo.files_count} files · {repo.lines_of_code:,} LOC",
            "progress": 100 if done else 0,
            "durationSec": dur,
            "tools": ["Python AST", "Regex TS Parser"],
            "findingsCount": repo.open_issues,
            "emblem": "root",
            "trace": [t for t in trace if "Indexed" in t["message"] or "Cloning" in t["message"] or "checked out" in t["message"]] or trace[-2:],
        },
        {
            "id": "ag-security",
            "name": "Security Agent",
            "role": "Checks secrets, unsafe patterns, and installed scanners",
            "status": "completed" if done else "waiting",
            "objective": "Audit source code for vulnerabilities & secrets",
            "currentTask": f"Reported {sec_count} security finding(s)",
            "progress": 100 if done else 0,
            "durationSec": dur,
            "tools": summary.get("tools_used", ["TraceRoot Static Checks"]),
            "findingsCount": sec_count,
            "emblem": "seed",
            "trace": [t for t in trace if "Security" in t["message"] or "security" in t["message"]] or trace[-2:],
        },
        {
            "id": "ag-quality",
            "name": "Quality Agent",
            "role": "Measures cyclomatic complexity, large files, and silent catches",
            "status": "completed" if done else "waiting",
            "objective": "Estimate maintainability and technical debt",
            "currentTask": f"Estimated {repo.tech_debt_hours}h debt across {summary.get('quality_issues', 0)} hotspots",
            "progress": 100 if done else 0,
            "durationSec": dur,
            "tools": ["Python AST Complexity"],
            "findingsCount": summary.get("quality_issues", 0),
            "emblem": "leaf",
            "trace": [t for t in trace if "quality" in t["message"].lower() or "Indexed" in t["message"]] or trace[-2:],
        },
        {
            "id": "ag-deps",
            "name": "Dependency Agent",
            "role": "Parses manifests and checks OSV vulnerability advisories",
            "status": "completed" if done else "waiting",
            "objective": "Audit requirements.txt and package.json",
            "currentTask": f"Audited {summary.get('dependencies_total', 0)} packages · {summary.get('dependencies_vulnerable', 0)} advisories",
            "progress": 100 if done else 0,
            "durationSec": dur,
            "tools": ["OSV API", "Manifest Parser"],
            "findingsCount": summary.get("dependencies_vulnerable", 0),
            "emblem": "branch",
            "trace": [t for t in trace if "package" in t["message"].lower() or "OSV" in t["message"]] or trace[-2:],
        },
    ]


@app.get("/v1/repositories/{repo_id}/history")
def get_repository_history(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    rows: list[dict[str, Any]] = []
    for j in db.scalars(select(ScanJobRecord).where(ScanJobRecord.repository_id == repo_id)).all():
        s = json.loads(j.summary_json or "{}")
        rows.append(
            {
                "id": j.id,
                "timestamp": j.created_at.isoformat(),
                "category": "scan",
                "title": f"Scan {j.status} on {repo.full_name}@{j.branch}",
                "actor": "LangGraph Orchestrator",
                "commitSha": j.branch,
                "result": f"Health {s.get('health_score', repo.health_score)}/100 · {s.get('files_count', repo.files_count)} files",
            }
        )
    for inv in db.scalars(select(InvestigationRecord).where(InvestigationRecord.repository_id == repo_id).limit(12)).all():
        rows.append(
            {
                "id": inv.id,
                "timestamp": inv.created_at.isoformat(),
                "category": "investigation",
                "title": inv.title,
                "actor": inv.assigned_agent,
                "commitSha": repo.default_branch,
                "result": f"{inv.severity.upper()} · {inv.file}:{inv.line}",
            }
        )
    for fx in db.scalars(select(FixProposalRecord).where(FixProposalRecord.repository_id == repo_id)).all():
        rows.append(
            {
                "id": fx.id,
                "timestamp": fx.created_at.isoformat(),
                "category": "fix",
                "title": fx.title,
                "actor": "Fix Agent",
                "commitSha": repo.default_branch,
                "result": fx.status.replace("-", " ").title(),
            }
        )
    rows.sort(key=lambda x: x["timestamp"], reverse=True)
    return rows


@app.get("/v1/repositories/{repo_id}/memory")
def get_repository_memory(repo_id: str, db: Session = Depends(get_db)):
    repo = _get_repo_or_404(repo_id, db)
    entries = []
    for m in db.scalars(
        select(MemoryRecord)
        .where(MemoryRecord.repository_id == repo_id)
        .order_by(desc(MemoryRecord.created_at))
    ).all():
        entries.append(
            {
                "id": m.id,
                "kind": m.kind,
                "title": m.title,
                "summary": m.summary,
                "outcome": m.outcome,
                "tags": json.loads(m.tags_json or "[]"),
                "files": json.loads(m.files_json or "[]"),
                "recordedAt": m.created_at.isoformat(),
                "author": m.author,
                "relevanceNote": f"Saved for {repo.full_name}",
            }
        )
    # Also surface real top findings as traceable memory items
    for inv in db.scalars(
        select(InvestigationRecord)
        .where(InvestigationRecord.repository_id == repo_id)
        .order_by(desc(InvestigationRecord.created_at))
        .limit(6)
    ).all():
        entries.append(
            {
                "id": f"mem-{inv.id}",
                "kind": "investigation",
                "title": inv.title,
                "summary": inv.description,
                "outcome": inv.suggested_remediation,
                "tags": [inv.category, inv.severity],
                "files": [inv.file],
                "recordedAt": inv.created_at.isoformat(),
                "author": inv.assigned_agent,
                "relevanceNote": f"Recorded during scan of {repo.full_name}",
            }
        )
    return entries


class CreateMemoryRequest(BaseModel):
    kind: str = "decision"
    title: str
    summary: str
    outcome: str = ""
    tags: list[str] = Field(default_factory=list)


@app.post("/v1/repositories/{repo_id}/memory")
def create_repository_memory(
    repo_id: str,
    body: CreateMemoryRequest,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    _get_repo_or_404(repo_id, db)
    rec = MemoryRecord(
        id=f"mem-{uuid.uuid4().hex[:8]}",
        repository_id=repo_id,
        kind=body.kind,
        title=body.title[:240],
        summary=body.summary,
        outcome=body.outcome,
        tags_json=json.dumps(body.tags),
        author=f"@{session.login}" if session else "Developer",
    )
    db.add(rec)
    db.commit()
    return {"id": rec.id, "ok": True}


@app.get("/v1/repositories/{repo_id}/notifications")
def get_repository_notifications(repo_id: str, db: Session = Depends(get_db)):
    """Real notifications matching all persisted findings, security alerts, pending fixes, and latest scan."""
    repo = _get_repo_or_404(repo_id, db)
    severity_rank = {"critical": 0, "high": 1, "medium": 2, "low": 3, "info": 4}
    items: list[dict[str, Any]] = []

    for fx in db.scalars(
        select(FixProposalRecord)
        .where(FixProposalRecord.repository_id == repo_id, FixProposalRecord.status == "awaiting-review")
        .order_by(desc(FixProposalRecord.created_at))
    ).all():
        items.append(
            {
                "id": f"notif-fix-{fx.id}",
                "title": f"Fix awaiting review: {fx.title[:70]}",
                "detail": f"{fx.file} — requires your approval before opening a PR.",
                "timestamp": fx.created_at.isoformat(),
                "severity": "high",
                "read": False,
                "href": "/app/fix-studio",
            }
        )

    for sf in db.scalars(
        select(SecurityFindingRecord)
        .where(SecurityFindingRecord.repository_id == repo_id)
        .order_by(desc(SecurityFindingRecord.created_at))
    ).all():
        items.append(
            {
                "id": f"notif-sec-{sf.id}",
                "title": f"Security: {sf.title[:70]}",
                "detail": f"{sf.tool} flagged {sf.file}:{sf.line}.",
                "timestamp": sf.created_at.isoformat(),
                "severity": sf.severity,
                "read": False,
                "href": "/app/security",
            }
        )

    for inv in db.scalars(
        select(InvestigationRecord)
        .where(InvestigationRecord.repository_id == repo_id)
        .order_by(desc(InvestigationRecord.created_at))
    ).all():
        items.append(
            {
                "id": f"notif-inv-{inv.id}",
                "title": inv.title[:80],
                "detail": f"{inv.assigned_agent} · {inv.file}:{inv.line}",
                "timestamp": inv.created_at.isoformat(),
                "severity": inv.severity,
                "read": False,
                "href": f"/app/investigations/{inv.id}",
            }
        )

    items.sort(key=lambda x: x["timestamp"], reverse=True)
    items.sort(key=lambda x: severity_rank.get(x["severity"], 5))

    latest_job = db.scalar(
        select(ScanJobRecord)
        .where(ScanJobRecord.repository_id == repo_id)
        .order_by(desc(ScanJobRecord.created_at))
    )
    if latest_job:
        s = json.loads(latest_job.summary_json or "{}")
        items.append(
            {
                "id": f"notif-scan-{latest_job.id}",
                "title": f"Scan {latest_job.status}: {repo.full_name}@{latest_job.branch}",
                "detail": (
                    f"Health {s.get('health_score', repo.health_score)}/100 · {s.get('files_count', repo.files_count)} files indexed."
                    if latest_job.status == "completed"
                    else (latest_job.error or "Scan in progress.")
                ),
                "timestamp": (latest_job.completed_at or latest_job.created_at).isoformat(),
                "severity": "info" if latest_job.status == "completed" else "high",
                "read": False,
                "href": "/app/history",
            }
        )

    return items


@app.post("/v1/scans")
async def create_scan(
    payload: CreateScanRequest,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    import asyncio

    try:
        owner, repo = parse_github_url(payload.repositoryUrl)
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))

    token = decrypt_secret(session.encrypted_access_token) if session else None

    # Fetch live repo metadata from GitHub (works for public repos without OAuth too)
    try:
        meta = await fetch_repository_meta(owner, repo, access_token=token)
        description = meta.get("description") or ""
        language = meta.get("language") or "Unknown"
        default_branch = meta.get("default_branch") or payload.branch or "main"
        visibility = "private" if meta.get("private") else "public"
    except Exception:
        description = ""
        language = "Unknown"
        default_branch = payload.branch or "main"
        visibility = "public"

    full_name = f"{owner}/{repo}"
    repo_rec = db.scalar(select(RepositoryRecord).where(RepositoryRecord.full_name == full_name))
    if not repo_rec:
        repo_rec = RepositoryRecord(
            id=f"repo-{uuid.uuid4().hex[:10]}",
            owner=owner,
            name=repo,
            full_name=full_name,
            url=f"https://github.com/{full_name}",
            description=description,
            language=language,
            default_branch=default_branch,
            visibility=visibility,
        )
        db.add(repo_rec)
        db.commit()
        db.refresh(repo_rec)

    scan_id = f"scan-{uuid.uuid4().hex[:10]}"
    branch = payload.branch or default_branch
    job = ScanJobRecord(
        id=scan_id,
        repository_id=repo_rec.id,
        branch=branch,
        modules_json=json.dumps(payload.modules),
        status="queued",
        progress=5,
        logs_json=json.dumps([{"timestamp": "00:00:00", "status": "OK", "text": f"Queued scan for {full_name}@{branch}"}]),
    )
    db.add(job)
    db.commit()

    # Kick off LangGraph scan pipeline in background
    asyncio.create_task(
        run_scan_pipeline(
            scan_id=scan_id,
            repository_id=repo_rec.id,
            owner=owner,
            repo=repo,
            branch=branch,
            modules=payload.modules,
            access_token=token,
        )
    )

    return {"jobId": scan_id, "repositoryId": repo_rec.id, "fullName": full_name, "branch": branch, "status": "queued"}


@app.get("/v1/scans/{scan_id}")
def get_scan(scan_id: str, db: Session = Depends(get_db)):
    job = db.get(ScanJobRecord, scan_id)
    if not job:
        raise HTTPException(status_code=404, detail="Scan job not found")
    return {
        "id": job.id,
        "repositoryId": job.repository_id,
        "branch": job.branch,
        "status": job.status,
        "progress": job.progress,
        "logs": json.loads(job.logs_json or "[]"),
        "summary": json.loads(job.summary_json or "{}"),
        "error": job.error,
        "createdAt": job.created_at.isoformat(),
        "completedAt": job.completed_at.isoformat() if job.completed_at else None,
    }


# ---------------------------------------------------------------------------
# Investigations, Security Findings, Fixes & Human-Gated PR Creation
# ---------------------------------------------------------------------------

@app.get("/v1/investigations")
def list_investigations(repository_id: Optional[str] = None, db: Session = Depends(get_db)):
    stmt = select(InvestigationRecord).order_by(desc(InvestigationRecord.created_at))
    if repository_id:
        stmt = stmt.where(InvestigationRecord.repository_id == repository_id)
    rows = db.scalars(stmt).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "description": r.description,
            "severity": r.severity,
            "status": r.status,
            "confidence": r.confidence,
            "file": r.file,
            "line": r.line,
            "category": r.category,
            "rootCause": r.root_cause,
            "reproductionStatus": "static-confirmed",
            "reproductionCommand": r.reproduction_command,
            "suggestedRemediation": r.suggested_remediation,
            "createdAt": r.created_at.isoformat(),
            "updatedAt": r.created_at.isoformat(),
            "assignedAgent": r.assigned_agent,
            "affectedModules": [r.file],
            "evidenceTrail": json.loads(r.evidence_json or "[]"),
        }
        for r in rows
    ]


@app.get("/v1/security")
def list_security_findings(repository_id: Optional[str] = None, db: Session = Depends(get_db)):
    stmt = select(SecurityFindingRecord).order_by(desc(SecurityFindingRecord.created_at))
    if repository_id:
        stmt = stmt.where(SecurityFindingRecord.repository_id == repository_id)
    rows = db.scalars(stmt).all()
    return [
        {
            "id": r.id,
            "title": r.title,
            "category": r.category,
            "severity": r.severity,
            "cwe": r.cwe,
            "file": r.file,
            "line": r.line,
            "tool": r.tool,
            "status": r.status,
            "description": r.description,
            "evidence": r.evidence,
            "remediation": r.remediation,
            "detectedAt": r.created_at.isoformat(),
        }
        for r in rows
    ]


@app.get("/v1/fixes")
def list_fixes(repository_id: Optional[str] = None, db: Session = Depends(get_db)):
    stmt = select(FixProposalRecord).order_by(desc(FixProposalRecord.created_at))
    if repository_id:
        stmt = stmt.where(FixProposalRecord.repository_id == repository_id)
    rows = db.scalars(stmt).all()
    out = []
    for r in rows:
        ext = r.file.rsplit(".", 1)[-1].lower() if "." in r.file else "text"
        lang_map = {
            "py": "python",
            "ts": "typescript",
            "tsx": "typescript",
            "js": "javascript",
            "jsx": "javascript",
            "go": "go",
            "rs": "rust",
            "java": "java",
        }
        try:
            explanation = json.loads(r.explanation_json or "[]")
            if not isinstance(explanation, list) or not explanation:
                explanation = [r.summary]
        except Exception:
            explanation = [r.summary]
        generated_tests = (r.generated_tests or "").strip() or "# Click 'Generate with Gemini' from an investigation or wait for Fix Agent output.\n# Tests execute strictly inside a Docker sandbox when available."
        out.append(
            {
                "id": r.id,
                "investigationId": r.investigation_id,
                "title": r.title,
                "file": r.file,
                "language": lang_map.get(ext, "text"),
                "status": r.status,
                "agentName": "Fix Agent (Gemini)" if r.generated_tests else "Fix Agent",
                "createdAt": r.created_at.isoformat(),
                "confidence": 85,
                "summary": r.summary,
                "explanation": explanation,
                "originalCode": r.original_code,
                "proposedCode": r.proposed_code,
                "generatedTests": generated_tests,
                "testResults": {
                    "suite": "Docker sandbox (not yet executed)" if not is_docker_available() else "Docker sandbox",
                    "passed": 0,
                    "failed": 0,
                    "durationMs": 0,
                    "items": [],
                },
                "regressionChecks": [],
                "linesAdded": len(r.proposed_code.splitlines()) if r.proposed_code else 0,
                "linesRemoved": len(r.original_code.splitlines()) if r.original_code else 0,
                "prNumber": r.pr_number,
            }
        )
    return out


# ---------------------------------------------------------------------------
# On-Demand Gemini AI Intelligence Endpoints (key stays strictly server-side)
# ---------------------------------------------------------------------------

def _serialize_investigation(r: InvestigationRecord) -> dict[str, Any]:
    return {
        "id": r.id,
        "title": r.title,
        "description": r.description,
        "severity": r.severity,
        "status": r.status,
        "confidence": r.confidence,
        "file": r.file,
        "line": r.line,
        "category": r.category,
        "rootCause": r.root_cause,
        "reproductionStatus": "static-confirmed",
        "reproductionCommand": r.reproduction_command,
        "suggestedRemediation": r.suggested_remediation,
        "createdAt": r.created_at.isoformat(),
        "updatedAt": r.created_at.isoformat(),
        "assignedAgent": r.assigned_agent,
        "affectedModules": [r.file],
        "evidenceTrail": json.loads(r.evidence_json or "[]"),
    }


def _read_repo_source(repo_id: str, rel_path: str, db: Session) -> str:
    repo = _get_repo_or_404(repo_id, db)
    workspace, _ = ensure_snapshot(repo)
    if not workspace:
        return ""
    return safe_read_workspace_file(workspace, rel_path) or ""


@app.post("/v1/investigations/{inv_id}/enrich")
async def enrich_investigation_with_gemini(inv_id: str, db: Session = Depends(get_db)):
    inv = db.get(InvestigationRecord, inv_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    source = _read_repo_source(inv.repository_id, inv.file, db)
    snippet, start_ln, end_ln = slice_code_window(source, inv.line, context_lines=45)
    prompt = f"""You are TraceRoot's senior software engineering investigator.
Analyze this real finding and the real source code window from `{inv.file}` (lines {start_ln}-{end_ln}).

Finding title: {inv.title}
Current severity: {inv.severity}
Current summary: {inv.description}
Line flagged: {inv.line}

Source code:
```
{snippet or '(source file unavailable in local workspace)'}
```

Respond strictly as a JSON object with these keys:
- "rootCause": concise, specific explanation citing exact symbols/lines from the snippet (2-4 sentences).
- "suggestedRemediation": concrete step-by-step fix guidance referencing the exact code (2-4 sentences).
- "confidence": integer 0-100 reflecting how strongly the code supports this finding.
- "reproductionCommand": a realistic pytest/lint/check command if applicable, else empty string.
- "evidenceNote": 1-2 sentences describing what in the code confirms or nuances this issue (note if it may be a false positive).
"""
    try:
        result = await generate_json(
            prompt,
            system_instruction="Be strictly grounded in the provided code. Never invent files, functions, or test results.",
        )
    except LLMError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    if isinstance(result.get("rootCause"), str) and result["rootCause"].strip():
        inv.root_cause = result["rootCause"].strip()
    if isinstance(result.get("suggestedRemediation"), str) and result["suggestedRemediation"].strip():
        inv.suggested_remediation = result["suggestedRemediation"].strip()
    if isinstance(result.get("reproductionCommand"), str):
        inv.reproduction_command = result["reproductionCommand"].strip()[:480]
    try:
        conf = int(result.get("confidence", inv.confidence))
        inv.confidence = max(1, min(100, conf))
    except (TypeError, ValueError):
        pass

    evidence = json.loads(inv.evidence_json or "[]")
    evidence.append(
        {
            "id": f"ev-ai-{uuid.uuid4().hex[:6]}",
            "stage": "verification",
            "label": f"Gemini analysis ({get_effective_model()})",
            "file": inv.file,
            "line": str(inv.line),
            "summary": str(result.get("evidenceNote") or inv.root_cause)[:500],
            "snippet": f"Reviewed lines {start_ln}-{end_ln} of {inv.file}",
            "tool": f"Gemini · {get_effective_model()}",
            "confidence": inv.confidence,
        }
    )
    inv.evidence_json = json.dumps(evidence)
    db.commit()
    return _serialize_investigation(inv)


@app.post("/v1/investigations/{inv_id}/generate-fix")
async def generate_fix_with_gemini(inv_id: str, db: Session = Depends(get_db)):
    inv = db.get(InvestigationRecord, inv_id)
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    source = _read_repo_source(inv.repository_id, inv.file, db)
    if not source.strip():
        raise HTTPException(
            status_code=400,
            detail=f"Source file '{inv.file}' is not available in the local workspace. Re-scan the repository first.",
        )
    snippet, start_ln, end_ln = slice_code_window(source, inv.line, context_lines=50)
    prompt = f"""You are TraceRoot's autonomous Fix Agent.
Prepare a minimal, safe code patch AND unit test code for this real issue in `{inv.file}`.

Issue: {inv.title}
Severity: {inv.severity}
Root cause: {inv.root_cause or inv.description}
Suggested remediation: {inv.suggested_remediation}
Flagged line: {inv.line}

Source code window (lines {start_ln}-{end_ln}, prefixed with line numbers for reference only):
```
{snippet}
```

Respond strictly as a JSON object with these keys:
- "title": short patch title (under 80 chars).
- "summary": 1-2 sentence summary of the change.
- "explanation": array of 2-4 concise bullet strings explaining why this patch fixes the root cause.
- "originalCode": exact relevant code excerpt (WITHOUT line number prefixes).
- "proposedCode": patched replacement code for that excerpt (clean, idiomatic, minimal diff, WITHOUT line number prefixes).
- "generatedTests": complete, runnable unit test code (e.g. pytest for Python, Jest/Vitest for TS/JS) targeting this change. Never claim tests were executed.
"""
    try:
        result = await generate_json(
            prompt,
            system_instruction="Produce clean minimal patches and realistic unit tests grounded strictly in the provided source code.",
            timeout=65.0,
        )
    except LLMError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    fix_id = f"fix-{uuid.uuid4().hex[:8]}"
    explanation = result.get("explanation")
    if not isinstance(explanation, list) or not explanation:
        explanation = [str(result.get("summary") or inv.suggested_remediation)]

    fix = FixProposalRecord(
        id=fix_id,
        repository_id=inv.repository_id,
        investigation_id=inv.id,
        title=str(result.get("title") or f"Fix: {inv.title}")[:240],
        file=inv.file,
        status="awaiting-review",
        summary=str(result.get("summary") or inv.suggested_remediation),
        original_code=str(result.get("originalCode") or ""),
        proposed_code=str(result.get("proposedCode") or ""),
        explanation_json=json.dumps([str(x) for x in explanation[:6]]),
        generated_tests=str(result.get("generatedTests") or ""),
        human_approved=False,
    )
    db.add(fix)
    inv.status = "fix-proposed"
    db.commit()
    return {"id": fix.id, "repositoryId": fix.repository_id, "investigationId": inv.id, "status": fix.status}


class GenerateDocRequest(BaseModel):
    path: str


@app.post("/v1/repositories/{repo_id}/docs/generate")
async def generate_doc_with_gemini(
    repo_id: str,
    body: GenerateDocRequest,
    db: Session = Depends(get_db),
):
    repo = _get_repo_or_404(repo_id, db)
    rel_path = body.path.strip()
    source = _read_repo_source(repo_id, rel_path, db)
    if not source.strip():
        raise HTTPException(status_code=400, detail=f"File '{rel_path}' could not be read from the scanned workspace.")

    prompt = f"""Write clear, concise, grounded technical documentation in Markdown for `{rel_path}` in repository `{repo.full_name}`.
Include:
1. Module overview (what it actually does)
2. Key functions/classes and parameters
3. Dependencies & integration points
4. Notable edge cases or caveats visible in the code

Source code (truncated if very large):
```
{source[:18000]}
```
"""
    try:
        markdown = await generate_text(
            prompt,
            system_instruction="Only document symbols, behavior, and dependencies actually visible in the source code.",
            temperature=0.2,
            timeout=55.0,
        )
    except LLMError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    return {
        "id": f"doc-ai-{abs(hash(rel_path)) % 1000000}",
        "title": f"{rel_path.rsplit('/', 1)[-1]} (Gemini Draft)",
        "path": rel_path,
        "kind": "generated",
        "coverage": 92,
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
        "summary": f"Generated on demand by Gemini ({get_effective_model()}) from {rel_path}.",
        "markdown": markdown,
    }


@app.post("/v1/repositories/{repo_id}/pull-requests/{pr_number}/review")
async def review_pull_request_with_gemini(
    repo_id: str,
    pr_number: int,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    repo = _get_repo_or_404(repo_id, db)
    token = decrypt_secret(session.encrypted_access_token) if session else None
    try:
        pr, files = await fetch_pull_request_detail_and_files(repo.owner, repo.name, pr_number, access_token=token)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not fetch PR #{pr_number} from GitHub: {exc.__class__.__name__}")

    diff_summary = "\n\n".join(
        f"File: {f.get('filename')} ({f.get('status')}, +{f.get('additions', 0)}/-{f.get('deletions', 0)})\n{(f.get('patch') or '')[:1500]}"
        for f in files[:12]
    )
    prompt = f"""You are TraceRoot's PR Review Agent. Review this real GitHub Pull Request carefully.

Repository: {repo.full_name}
PR #{pr_number}: {pr.get('title')}
Author: {pr.get('user', {}).get('login', 'unknown')}
Description: {(pr.get('body') or '')[:1500]}

Changed files & patches:
{diff_summary or '(no patch content returned by GitHub)'}

Respond strictly as a JSON object with keys:
- "riskLevel": one of "low", "medium", "high", "critical".
- "aiSummary": concise 2-4 sentence engineering review summary.
- "potentialBugs": array of up to 4 specific strings describing real risks seen in the diff (empty array if none).
- "missingTests": array of up to 4 specific strings describing test coverage gaps (empty array if none).
- "suggestedImprovements": array of up to 4 concrete improvement suggestions.
"""
    try:
        review = await generate_json(
            prompt,
            system_instruction="Be concrete, constructive, and grounded strictly in the provided diff.",
            timeout=55.0,
        )
    except LLMError as exc:
        raise HTTPException(status_code=503, detail=str(exc))

    risk = str(review.get("riskLevel", "medium")).lower()
    if risk not in ("low", "medium", "high", "critical"):
        risk = "medium"
    return {
        "riskLevel": risk,
        "aiSummary": str(review.get("aiSummary") or ""),
        "potentialBugs": [str(x) for x in (review.get("potentialBugs") or [])[:4]],
        "missingTests": [str(x) for x in (review.get("missingTests") or [])[:4]],
        "suggestedImprovements": [str(x) for x in (review.get("suggestedImprovements") or [])[:4]],
        "filesChanged": len(files),
        "additions": sum(int(f.get("additions", 0)) for f in files),
        "deletions": sum(int(f.get("deletions", 0)) for f in files),
        "model": get_effective_model(),
    }


class AuthorizePrRequest(BaseModel):
    confirmed: bool = False
    headBranch: str = "traceroot/proposed-fix"
    baseBranch: str = "main"


@app.post("/v1/fixes/{fix_id}/open-pr")
async def authorize_pull_request(
    fix_id: str,
    body: AuthorizePrRequest,
    db: Session = Depends(get_db),
    session: Optional[UserSessionRecord] = Depends(_get_current_session),
):
    if not body.confirmed:
        raise HTTPException(
            status_code=400,
            detail="Explicit human authorization (confirmed=true) is required before creating a pull request.",
        )
    if not session:
        raise HTTPException(status_code=401, detail="Sign in with GitHub to open a pull request.")

    fix = db.get(FixProposalRecord, fix_id)
    if not fix:
        raise HTTPException(status_code=404, detail="Fix proposal not found.")
    repo_rec = db.get(RepositoryRecord, fix.repository_id)
    if not repo_rec:
        raise HTTPException(status_code=404, detail="Repository not found.")

    token = decrypt_secret(session.encrypted_access_token)
    if not token:
        raise HTTPException(status_code=401, detail="Stored GitHub session unavailable.")

    pr = await create_github_pull_request(
        owner=repo_rec.owner,
        repo=repo_rec.name,
        head_branch=body.headBranch,
        base_branch=body.baseBranch,
        title=f"[TraceRoot] {fix.title}",
        body=f"Authorized by @{session.login} via TraceRoot Fix Studio.\n\n{fix.summary}",
        access_token=token,
    )
    fix.human_approved = True
    fix.status = "pr-opened"
    fix.pr_number = pr.get("number")
    fix.pr_url = pr.get("html_url")
    db.commit()
    return {"prNumber": fix.pr_number, "prUrl": fix.pr_url}
