from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    environment: str = "development"
    frontend_url: str = "http://localhost:3000"
    backend_url: str = "http://localhost:8000"

    session_secret: str = "dev-traceroot-local-secret-change-in-production"
    token_encryption_key: str = ""

    database_url: str = "sqlite:///./traceroot.db"
    redis_url: str = ""
    qdrant_url: str = ""

    github_client_id: str = ""
    github_client_secret: str = ""
    github_oauth_scope: str = "read:user user:email repo"

    llm_provider: str = "none"
    llm_api_key: str = ""
    llm_model: str = ""
    ollama_base_url: str = "http://localhost:11434"

    workspaces_dir: str = "./workspaces"
    max_repo_files: int = 500
    enable_docker_sandbox: bool = True
    enable_online_osv_lookup: bool = True

    @property
    def github_oauth_configured(self) -> bool:
        return bool(self.github_client_id and self.github_client_secret)

    @property
    def llm_configured(self) -> bool:
        if self.llm_provider == "ollama":
            return bool(self.llm_model)
        return self.llm_provider not in ("", "none") and bool(self.llm_api_key)


settings = Settings()
