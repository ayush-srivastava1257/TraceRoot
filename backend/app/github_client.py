from __future__ import annotations

import re
import subprocess
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urlparse

import httpx

from app.config import settings

GITHUB_API = "https://api.github.com"
GITHUB_OAUTH_AUTHORIZE = "https://github.com/login/oauth/authorize"
GITHUB_OAUTH_TOKEN = "https://github.com/login/oauth/access_token"

REPO_URL_RE = re.compile(r"^https://github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$")


def parse_github_url(url: str) -> tuple[str, str]:
    """Validate and extract (owner, repo) strictly from https://github.com/<owner>/<repo>."""
    cleaned = url.strip()
    m = REPO_URL_RE.match(cleaned)
    if not m:
        raise ValueError("Please provide a valid GitHub repository URL like https://github.com/owner/repo")
    return m.group(1), m.group(2)


def build_authorize_url(state: str) -> str:
    from urllib.parse import urlencode

    params = {
        "client_id": settings.github_client_id,
        "redirect_uri": f"{settings.backend_url.rstrip('/')}/v1/auth/github/callback",
        "scope": settings.github_oauth_scope,
        "state": state,
    }
    return f"{GITHUB_OAUTH_AUTHORIZE}?{urlencode(params)}"


async def exchange_code_for_token(code: str) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(
            GITHUB_OAUTH_TOKEN,
            headers={"Accept": "application/json"},
            data={
                "client_id": settings.github_client_id,
                "client_secret": settings.github_client_secret,
                "code": code,
                "redirect_uri": f"{settings.backend_url.rstrip('/')}/v1/auth/github/callback",
            },
        )
        resp.raise_for_status()
        data = resp.json()
        if "error" in data:
            raise RuntimeError(data.get("error_description") or data["error"])
        return data


def _gh_headers(access_token: Optional[str] = None) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "TraceRoot-Platform/1.0",
    }
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    return headers


async def fetch_github_user(access_token: str) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"{GITHUB_API}/user", headers=_gh_headers(access_token))
        resp.raise_for_status()
        return resp.json()


async def fetch_user_repositories(access_token: str, per_page: int = 30) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(
            f"{GITHUB_API}/user/repos",
            headers=_gh_headers(access_token),
            params={"sort": "updated", "per_page": per_page, "affiliation": "owner,collaborator,organization_member"},
        )
        resp.raise_for_status()
        return resp.json()


async def fetch_repository_meta(
    owner: str, repo: str, access_token: Optional[str] = None
) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"{GITHUB_API}/repos/{owner}/{repo}", headers=_gh_headers(access_token))
        resp.raise_for_status()
        return resp.json()


async def fetch_repository_branches(
    owner: str, repo: str, access_token: Optional[str] = None
) -> list[str]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/branches",
            headers=_gh_headers(access_token),
            params={"per_page": 30},
        )
        resp.raise_for_status()
        return [b["name"] for b in resp.json()]


def clone_repository_shallow(
    owner: str,
    repo: str,
    branch: str,
    dest_dir: Path,
    access_token: Optional[str] = None,
) -> Path:
    """Shallow-clone a repository into an isolated workspace directory without leaking tokens."""
    if dest_dir.exists():
        import shutil
        shutil.rmtree(dest_dir, ignore_errors=True)
    dest_dir.parent.mkdir(parents=True, exist_ok=True)

    # Validate branch characters to prevent git option injection
    if not re.match(r"^[A-Za-z0-9._/\-]+$", branch):
        raise ValueError("Invalid branch name")

    clone_url = f"https://github.com/{owner}/{repo}.git"
    cmd = ["git", "clone", "--depth", "1", "--branch", branch, clone_url, str(dest_dir)]
    env = {"GIT_TERMINAL_PROMPT": "0"}
    if access_token:
        # Pass token via ephemeral git http extraheader (never embedded in URL or logged)
        import base64
        basic = base64.b64encode(f"x-access-token:{access_token}".encode("utf-8")).decode("utf-8")
        cmd = [
            "git",
            "-c",
            f"http.https://github.com/.extraheader=AUTHORIZATION: basic {basic}",
            "clone",
            "--depth",
            "1",
            "--branch",
            branch,
            clone_url,
            str(dest_dir),
        ]

    import os
    full_env = {**os.environ, **env}
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120, env=full_env)
    if proc.returncode != 0:
        safe_err = proc.stderr.replace(access_token, "[REDACTED]") if access_token else proc.stderr
        raise RuntimeError(f"git clone failed: {safe_err.strip()[:400]}")
    return dest_dir


async def create_github_pull_request(
    owner: str,
    repo: str,
    head_branch: str,
    base_branch: str,
    title: str,
    body: str,
    access_token: str,
) -> dict[str, Any]:
    """Opens a GitHub PR ONLY after explicit human authorization."""
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.post(
            f"{GITHUB_API}/repos/{owner}/{repo}/pulls",
            headers=_gh_headers(access_token),
            json={
                "title": title,
                "head": head_branch,
                "base": base_branch,
                "body": body,
                "draft": True,
            },
        )
        resp.raise_for_status()
        return resp.json()


async def fetch_repository_commits(
    owner: str, repo: str, branch: str = "main", access_token: Optional[str] = None, per_page: int = 12
) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/commits",
            headers=_gh_headers(access_token),
            params={"sha": branch, "per_page": per_page},
        )
        resp.raise_for_status()
        return resp.json()


async def fetch_repository_pulls(
    owner: str, repo: str, access_token: Optional[str] = None, per_page: int = 20
) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/pulls",
            headers=_gh_headers(access_token),
            params={"state": "all", "sort": "updated", "per_page": per_page},
        )
        resp.raise_for_status()
        return resp.json()


async def fetch_repository_workflow_runs(
    owner: str, repo: str, access_token: Optional[str] = None, per_page: int = 15
) -> list[dict[str, Any]]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/actions/runs",
            headers=_gh_headers(access_token),
            params={"per_page": per_page},
        )
        resp.raise_for_status()
        return resp.json().get("workflow_runs", [])


async def fetch_pull_request_detail_and_files(
    owner: str, repo: str, pr_number: int, access_token: Optional[str] = None
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    async with httpx.AsyncClient(timeout=15.0) as client:
        pr_resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/pulls/{pr_number}",
            headers=_gh_headers(access_token),
        )
        pr_resp.raise_for_status()
        files_resp = await client.get(
            f"{GITHUB_API}/repos/{owner}/{repo}/pulls/{pr_number}/files",
            headers=_gh_headers(access_token),
            params={"per_page": 20},
        )
        files_resp.raise_for_status()
        return pr_resp.json(), files_resp.json()
