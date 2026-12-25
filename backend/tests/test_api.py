from pathlib import Path

from fastapi.testclient import TestClient

from app.analyzers.repo_scanner import scan_repository
from app.analyzers.security_scanner import scan_security
from app.db import init_db
from app.github_client import parse_github_url
from app.main import app
from app.sandbox import run_isolated_verification


init_db()
client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["service"] == "traceroot-backend"
    assert "langgraph_available" in body
    assert "github_oauth_configured" in body


def test_auth_me_unauthenticated():
    resp = client.get("/v1/auth/me")
    assert resp.status_code == 200
    assert resp.json()["authenticated"] is False


def test_github_url_validation():
    owner, repo = parse_github_url("https://github.com/fastapi/fastapi")
    assert owner == "fastapi"
    assert repo == "fastapi"

    owner2, repo2 = parse_github_url("https://github.com/org-name/my-repo.git")
    assert owner2 == "org-name"
    assert repo2 == "my-repo"

    try:
        parse_github_url("https://evil.example.com/a/b")
        assert False, "Should have rejected non-GitHub URL"
    except ValueError:
        pass


def test_pr_endpoint_requires_human_confirmation():
    resp = client.post("/v1/fixes/fix-001/open-pr", json={"confirmed": False})
    assert resp.status_code == 400
    assert "confirmed=true" in resp.json()["detail"]


def test_repo_and_security_scanners_on_temp_fixture(tmp_path: Path):
    sample = tmp_path / "service.py"
    sample.write_text(
        """
def risky(x):
    try:
        return eval(x)
    except Exception:
        pass
""",
        encoding="utf-8",
    )
    repo_report = scan_repository(tmp_path)
    assert repo_report["files_count"] == 1
    assert repo_report["primary_language"] == "Python"
    assert len(repo_report["quality_issues"]) >= 1

    sec_report = scan_security(tmp_path)
    assert any("eval()" in f["title"] for f in sec_report["findings"])


def test_security_scanner_ignores_method_eval_false_positive(tmp_path: Path):
    ml_file = tmp_path / "train.py"
    ml_file.write_text(
        """
# eval(should_be_ignored_in_comment)
model.eval()
matcher.exec(text)
""",
        encoding="utf-8",
    )
    sec_report = scan_security(tmp_path)
    assert len(sec_report["findings"]) == 0


def test_sandbox_refuses_host_execution_without_docker(tmp_path: Path):
    # Ensure untrusted code never executes directly on the host when Docker is absent
    res = run_isolated_verification(tmp_path, ["pytest"])
    assert res["mode"] in ("sandbox-unavailable", "docker-sandbox")


def test_llm_json_parser_and_code_window():
    from app.llm_client import LLMError, extract_json_object, slice_code_window

    parsed = extract_json_object('```json\n{"rootCause": "bad null check", "confidence": 91}\n```')
    assert parsed["rootCause"] == "bad null check"
    assert parsed["confidence"] == 91

    try:
        extract_json_object("no json here at all")
        assert False, "Should have raised LLMError"
    except LLMError:
        pass

    sample = "\n".join(f"line_{i}" for i in range(1, 21))
    window, start, end = slice_code_window(sample, target_line=10, context_lines=2)
    assert start == 8
    assert end == 12
    assert "10: line_10" in window
