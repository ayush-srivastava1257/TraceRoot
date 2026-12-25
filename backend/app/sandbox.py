from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Any

from app.config import settings


def is_docker_available() -> bool:
    return bool(settings.enable_docker_sandbox and shutil.which("docker"))


def run_isolated_verification(repo_dir: Path, command: list[str], timeout_sec: int = 90) -> dict[str, Any]:
    """
    Execute verification tests STRICTLY inside an isolated Docker container
    (no network, memory/CPU caps, non-root where configured).
    Never executes untrusted repository code directly on the host machine.
    """
    if not is_docker_available():
        return {
            "executed": False,
            "mode": "sandbox-unavailable",
            "status": "blocked",
            "message": (
                "Docker sandbox is not available on this host. "
                "For security, TraceRoot never executes untrusted repository code directly on the host machine."
            ),
            "stdout": "",
            "stderr": "",
        }

    image = "python:3.12-slim"
    cmd = [
        "docker",
        "run",
        "--rm",
        "--network",
        "none",
        "--memory",
        "512m",
        "--cpus",
        "1.0",
        "-v",
        f"{repo_dir.resolve()}:/workspace:ro",
        "-w",
        "/workspace",
        image,
        *command,
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_sec)
        return {
            "executed": True,
            "mode": "docker-sandbox",
            "status": "passed" if proc.returncode == 0 else "failed",
            "exit_code": proc.returncode,
            "stdout": proc.stdout[-4000:],
            "stderr": proc.stderr[-2000:],
        }
    except subprocess.TimeoutExpired:
        return {
            "executed": True,
            "mode": "docker-sandbox",
            "status": "timeout",
            "message": f"Verification timed out after {timeout_sec}s inside Docker sandbox.",
            "stdout": "",
            "stderr": "",
        }
