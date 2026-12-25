# TraceRoot

**Understand the code. Find the problem. Trace the root. Fix it.**

TraceRoot is an autonomous AI software engineering intelligence platform inspired by botanical prints, stippled ink illustration, and modern developer tools. It connects to GitHub repositories, maps architecture and dependencies, investigates bugs and security issues with evidence trails, drafts patches and unit tests with Gemini, and requires explicit human approval before opening pull requests.

## Features

- **Public Landing Page (`/`)** — Editorial Forest & Blush design with a seeded stippled tree crossing an antique gold horizon, scroll-linked 7-step investigation workflow, 16 specialized agents, 46 expandable capabilities, and a 14-node technology root network.
- **5-Step Onboarding (`/onboarding`)** — Connect via GitHub OAuth or paste any public GitHub URL, pick analysis modules, stream live scan logs, and enter the workspace.
- **14 Workspace Modules (`/app/*`)**
  - **Overview** — Real health scores, open issues, security findings, technical debt, commits, and agent traces.
  - **Repositories & Codebase Explorer** — Connected repos, branches, real file tree, and safe file viewer.
  - **Architecture Map** — Interactive React Flow Root layout with distinct curved dependency lanes, side bypass corridors for skip-layer links, gold incoming highlight, hover `source → target` labels, and full-width mode.
  - **Investigations** — Root-trail evidence chains with on-demand **Enrich with Gemini** and **Generate fix & tests**.
  - **Security Center** — Static security checks (plus Semgrep/Gitleaks when installed on the host) and dependency advisories via OSV.
  - **Code Quality & Dependencies** — AST complexity/debt charts and manifest auditing (`requirements.txt`, `package.json`).
  - **CI/CD Intelligence & Pull Requests** — Live GitHub Actions runs, GitHub PRs, and on-demand **Run AI Review**.
  - **Fix Studio** — Side-by-side diffs, generated unit test code, honest Docker sandbox execution status, and explicit human-approved PR creation.
  - **Documentation, Engineering Memory, Agent Activity, History & Settings** — Real markdown docs + **Generate with Gemini**, persistent architectural decisions, and public-safe settings.

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, React Flow (`@xyflow/react`), Recharts, Framer Motion, Lucide Icons
- **Backend:** Python 3.12, FastAPI, LangGraph, SQLAlchemy (SQLite local dev / PostgreSQL via Docker Compose), `httpx`
- **Optional AI:** Gemini REST API (`gemini-3.5-flash-lite` by default, strictly server-side)
- **Optional Scanners:** Semgrep, Gitleaks, OSV-Scanner, Docker sandbox

## Quickstart

### 1. Frontend

```bash
npm install
copy .env.example .env.local   # On macOS/Linux: cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

### 2. Backend (FastAPI + SQLite)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Visit `http://localhost:8000/health` to verify backend capabilities.

### 3. Optional Integrations (configured in `backend/.env`)

- **GitHub OAuth:** Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` (callback URL: `http://localhost:8000/v1/auth/github/callback`). Tokens are Fernet-encrypted and kept strictly server-side behind `HttpOnly` signed cookies.
- **Gemini AI:** Set:
  ```env
  LLM_PROVIDER=gemini
  LLM_API_KEY=your_gemini_api_key
  LLM_MODEL=gemini-3.5-flash-lite
  ```
- **Docker Compose (Postgres + Redis + Qdrant):** See `docker-compose.yml` and [backend/README.md](backend/README.md).

## Security Guarantees

- **No secrets in frontend code** — GitHub OAuth tokens and Gemini API keys remain strictly server-side in `backend/.env` (ignored by Git).
- **No host code execution** — TraceRoot refuses to execute untrusted repository code directly on the host machine; isolated verification requires Docker.
- **Human-gated pull requests** — Creating a GitHub PR requires explicit user confirmation (`confirmed: true`).
- **Honest status reporting** — Unexecuted tests, missing Docker sandboxes, and unconfigured providers are clearly labeled rather than simulated as live results.

## Running Tests

```bash
cd backend
.\.venv\Scripts\python.exe -m pytest tests -q
```

Frontend typecheck & build:

```bash
npx tsc --noEmit
npm run build
```

## Note on Local Ports

The default example config uses port `8000`. If port `8000` is occupied locally, set `BACKEND_URL=http://localhost:8001` in `backend/.env` and `NEXT_PUBLIC_TRACEROOT_API_URL=http://localhost:8001` in `.env.local`.
