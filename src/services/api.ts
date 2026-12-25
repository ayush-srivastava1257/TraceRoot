/**
 * TraceRoot API Service Boundary
 * ------------------------------------------------------------
 * Connects cleanly to the FastAPI + LangGraph backend (Phase A)
 * and GitHub OAuth / REST APIs (Phase B).
 *
 * Automatically reports whether the backend is reachable and
 * gracefully falls back to Demo Mode without fabricating live data.
 */

import type {
  AnalysisModuleId,
  ConnectionMode,
  FixPatch,
  Investigation,
  Repository,
} from "@/types/traceroot";
import {
  DEMO_FIX_PATCHES,
  DEMO_INVESTIGATIONS,
  DEMO_REPOSITORIES,
} from "@/data/demo-data";

export const API_CONFIG = {
  baseUrl: (process.env.NEXT_PUBLIC_TRACEROOT_API_URL ?? "http://localhost:8000").replace(/\/$/, ""),
  explicitlyConfigured: Boolean(process.env.NEXT_PUBLIC_TRACEROOT_API_URL),
};

export interface BackendHealth {
  status: string;
  service: string;
  environment: string;
  database: string;
  langgraph_available: boolean;
  github_oauth_configured: boolean;
  docker_sandbox_available: boolean;
  llm_configured: boolean;
  llm_provider: string;
  llm_model?: string;
}

export interface AuthUser {
  login: string;
  name: string;
  email: string;
  avatar_url: string;
  scope: string;
}

export interface ScanJobResponse {
  id: string;
  repositoryId: string;
  branch: string;
  status: "queued" | "running" | "completed" | "failed";
  progress: number;
  logs: { timestamp: string; status: "OK" | "RUNNING" | "WAITING" | "WARN" | "ERR" | "NOTE"; text: string }[];
  summary: Record<string, unknown>;
  error?: string | null;
}

export interface ConnectGitHubRequest {
  repositoryUrl: string;
  branch: string;
  modules: AnalysisModuleId[];
}

export interface ApiResult<T> {
  ok: boolean;
  mode: ConnectionMode;
  data?: T;
  error?: string;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${API_CONFIG.baseUrl}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
}

export const traceRootApi = {
  async checkHealth(): Promise<BackendHealth | null> {
    try {
      const controller = new AbortController();
      const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(API_CONFIG.baseUrl);
      // Hosted free-tier backends (e.g. Render) can take 20-45s on cold start
      const timer = setTimeout(() => controller.abort(), isLocal ? 2500 : 45000);
      const res = await fetch(`${API_CONFIG.baseUrl}/health`, {
        signal: controller.signal,
        credentials: "include",
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      return (await res.json()) as BackendHealth;
    } catch {
      return null;
    }
  },

  async getAuthMe(): Promise<{ authenticated: boolean; github_oauth_configured: boolean; user: AuthUser | null }> {
    try {
      const res = await fetchJson("/v1/auth/me");
      if (!res.ok) return { authenticated: false, github_oauth_configured: false, user: null };
      return await res.json();
    } catch {
      return { authenticated: false, github_oauth_configured: false, user: null };
    }
  },

  async logout(): Promise<void> {
    try {
      await fetchJson("/v1/auth/logout", { method: "POST" });
    } catch {
      // ignore network error on logout
    }
  },

  async startGitHubOAuth(): Promise<ApiResult<{ redirectUrl: string }>> {
    const health = await this.checkHealth();
    if (!health) {
      return {
        ok: false,
        mode: "demo",
        error:
          "TraceRoot backend is not reachable at " +
          API_CONFIG.baseUrl +
          ". Start the FastAPI server (`uvicorn app.main:app --port 8000`) or continue in Demo Workspace.",
      };
    }
    if (!health.github_oauth_configured) {
      return {
        ok: false,
        mode: "connected",
        error:
          "Backend is online, but GitHub OAuth credentials (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) are not yet set in backend/.env. You can still scan any public GitHub URL or explore Demo Workspace.",
      };
    }
    return {
      ok: true,
      mode: "connected",
      data: { redirectUrl: `${API_CONFIG.baseUrl}/v1/auth/github/login` },
    };
  },

  async listRepositories(): Promise<ApiResult<Repository[]>> {
    try {
      const res = await fetchJson("/v1/repositories");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const liveRepos = (await res.json()) as Repository[];
      if (liveRepos.length > 0) {
        return { ok: true, mode: "connected", data: liveRepos };
      }
      return { ok: true, mode: "demo", data: DEMO_REPOSITORIES };
    } catch {
      return { ok: true, mode: "demo", data: DEMO_REPOSITORIES };
    }
  },

  async listGitHubRepositories(): Promise<ApiResult<Repository[]>> {
    try {
      const res = await fetchJson("/v1/github/repositories");
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return { ok: false, mode: "connected", error: errBody.detail ?? `HTTP ${res.status}` };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch (err) {
      return {
        ok: false,
        mode: "demo",
        error: err instanceof Error ? err.message : "Unable to reach GitHub endpoint",
      };
    }
  },

  async verifyPublicRepository(repositoryUrl: string): Promise<
    ApiResult<{
      id: string;
      name: string;
      fullName: string;
      owner: string;
      description: string;
      language: string;
      defaultBranch: string;
      branches: string[];
      visibility: string;
      lastUpdated: string;
      url: string;
      stars?: number;
    }>
  > {
    try {
      const res = await fetchJson("/v1/github/verify-public", {
        method: "POST",
        body: JSON.stringify({ repositoryUrl }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return {
          ok: false,
          mode: "connected",
          error: errBody.detail ?? `Verification failed (${res.status})`,
        };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return {
        ok: false,
        mode: "demo",
        error: `Backend unreachable at ${API_CONFIG.baseUrl}. Start the FastAPI backend to verify public GitHub repositories.`,
      };
    }
  },

  async requestAnalysis(payload: ConnectGitHubRequest): Promise<ApiResult<{ jobId: string; repositoryId?: string }>> {
    if (!payload.repositoryUrl.trim()) {
      return { ok: true, mode: "demo", data: { jobId: `demo-job-${Date.now()}` } };
    }
    try {
      const res = await fetchJson("/v1/scans", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return {
          ok: false,
          mode: "connected",
          error: errBody.detail ?? `Scan request failed (${res.status})`,
        };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return {
        ok: false,
        mode: "demo",
        error: `Backend unreachable at ${API_CONFIG.baseUrl}. Running simulated Demo Workspace instead.`,
      };
    }
  },

  async getScanStatus(jobId: string): Promise<ApiResult<ScanJobResponse>> {
    try {
      const res = await fetchJson(`/v1/scans/${jobId}`);
      if (!res.ok) return { ok: false, mode: "connected", error: `HTTP ${res.status}` };
      return { ok: true, mode: "connected", data: await res.json() };
    } catch (err) {
      return {
        ok: false,
        mode: "connected",
        error: err instanceof Error ? err.message : "Failed to poll scan status",
      };
    }
  },

  async listInvestigations(repositoryId?: string): Promise<ApiResult<Investigation[]>> {
    try {
      const qs = repositoryId ? `?repository_id=${encodeURIComponent(repositoryId)}` : "";
      const res = await fetchJson(`/v1/investigations${qs}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = (await res.json()) as Investigation[];
      return { ok: true, mode: repositoryId ? "connected" : rows.length > 0 ? "connected" : "demo", data: rows };
    } catch {
      return { ok: true, mode: "demo", data: DEMO_INVESTIGATIONS };
    }
  },

  async listSecurityFindings(repositoryId: string) {
    const res = await fetchJson(`/v1/security?repository_id=${encodeURIComponent(repositoryId)}`);
    if (!res.ok) return [];
    return await res.json();
  },

  async listFixPatches(repositoryId?: string): Promise<ApiResult<FixPatch[]>> {
    try {
      const qs = repositoryId ? `?repository_id=${encodeURIComponent(repositoryId)}` : "";
      const res = await fetchJson(`/v1/fixes${qs}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = (await res.json()) as FixPatch[];
      return { ok: true, mode: repositoryId ? "connected" : rows.length > 0 ? "connected" : "demo", data: rows };
    } catch {
      return { ok: true, mode: "demo", data: DEMO_FIX_PATCHES };
    }
  },

  async getRepositoryFiles(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/files`);
    if (!res.ok) return null;
    return await res.json();
  },

  async getRepositoryFileContent(repositoryId: string, path: string): Promise<string | null> {
    const res = await fetchJson(
      `/v1/repositories/${encodeURIComponent(repositoryId)}/file?path=${encodeURIComponent(path)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.content === "string" ? data.content : null;
  },

  async getRepositoryArchitecture(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/architecture`);
    if (!res.ok) return null;
    return await res.json();
  },

  async getRepositoryQuality(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/quality`);
    if (!res.ok) return null;
    return await res.json();
  },

  async getRepositoryDependencies(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/dependencies`);
    if (!res.ok) return null;
    return await res.json();
  },

  async getRepositoryDocs(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/docs`);
    if (!res.ok) return null;
    return await res.json();
  },

  async getRepositoryCommits(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/commits`);
    if (!res.ok) return [];
    return await res.json();
  },

  async getRepositoryPullRequests(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/pull-requests`);
    if (!res.ok) return [];
    return await res.json();
  },

  async getRepositoryCiCd(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/cicd`);
    if (!res.ok) return [];
    return await res.json();
  },

  async getRepositoryAgents(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/agents`);
    if (!res.ok) return [];
    return await res.json();
  },

  async getRepositoryHistory(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/history`);
    if (!res.ok) return [];
    return await res.json();
  },

  async getRepositoryMemory(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/memory`);
    if (!res.ok) return [];
    return await res.json();
  },

  async addRepositoryMemory(
    repositoryId: string,
    body: { kind: string; title: string; summary: string; outcome: string; tags: string[] }
  ) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/memory`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    return res.ok;
  },

  async getRepositoryNotifications(repositoryId: string) {
    const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/notifications`);
    if (!res.ok) return [];
    return await res.json();
  },

  async enrichInvestigation(invId: string): Promise<ApiResult<Investigation>> {
    try {
      const res = await fetchJson(`/v1/investigations/${encodeURIComponent(invId)}/enrich`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, mode: "connected", error: err.detail ?? `Enrichment failed (${res.status})` };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return { ok: false, mode: "connected", error: "Could not reach backend for Gemini analysis." };
    }
  },

  async generateFixForInvestigation(
    invId: string
  ): Promise<ApiResult<{ id: string; repositoryId: string; investigationId: string; status: string }>> {
    try {
      const res = await fetchJson(`/v1/investigations/${encodeURIComponent(invId)}/generate-fix`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, mode: "connected", error: err.detail ?? `Fix generation failed (${res.status})` };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return { ok: false, mode: "connected", error: "Could not reach backend for Gemini fix generation." };
    }
  },

  async generateDocForFile(
    repositoryId: string,
    path: string
  ): Promise<ApiResult<{ id: string; title: string; path: string; kind: "generated"; coverage: number; lastUpdated: string; summary: string; markdown: string }>> {
    try {
      const res = await fetchJson(`/v1/repositories/${encodeURIComponent(repositoryId)}/docs/generate`, {
        method: "POST",
        body: JSON.stringify({ path }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, mode: "connected", error: err.detail ?? `Doc generation failed (${res.status})` };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return { ok: false, mode: "connected", error: "Could not reach backend for Gemini documentation." };
    }
  },

  async reviewPullRequest(
    repositoryId: string,
    prNumber: number
  ): Promise<
    ApiResult<{
      riskLevel: "low" | "medium" | "high" | "critical";
      aiSummary: string;
      potentialBugs: string[];
      missingTests: string[];
      suggestedImprovements: string[];
      filesChanged: number;
      additions: number;
      deletions: number;
      model: string;
    }>
  > {
    try {
      const res = await fetchJson(
        `/v1/repositories/${encodeURIComponent(repositoryId)}/pull-requests/${prNumber}/review`,
        { method: "POST" }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { ok: false, mode: "connected", error: err.detail ?? `PR review failed (${res.status})` };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return { ok: false, mode: "connected", error: "Could not reach backend for Gemini PR review." };
    }
  },

  async authorizePullRequest(fixId: string): Promise<ApiResult<{ prUrl: string; prNumber: number }>> {
    const health = await this.checkHealth();
    if (!health) {
      return {
        ok: true,
        mode: "demo",
        data: { prNumber: 125, prUrl: `#demo-pr-${fixId}` },
      };
    }
    try {
      const res = await fetchJson(`/v1/fixes/${fixId}/open-pr`, {
        method: "POST",
        body: JSON.stringify({ confirmed: true }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return {
          ok: false,
          mode: "connected",
          error: errBody.detail ?? `Unable to open PR (${res.status})`,
        };
      }
      return { ok: true, mode: "connected", data: await res.json() };
    } catch {
      return {
        ok: true,
        mode: "demo",
        data: { prNumber: 125, prUrl: `#demo-pr-${fixId}` },
      };
    }
  },
};
