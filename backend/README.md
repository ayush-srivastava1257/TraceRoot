# TraceRoot Backend (FastAPI + LangGraph + GitHub OAuth)

## Local Quickstart (Zero-Config SQLite Mode)

```powershell
cd backend
copy .env.example .env
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Visit `http://localhost:8000/health` or `http://localhost:8000/docs`.

## Enabling GitHub OAuth (Phase B)

1. Go to GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**
2. Set:
   - **Homepage URL:** `http://localhost:3000`
   - **Authorization callback URL:** `http://localhost:8000/v1/auth/github/callback`
3. Copy your Client ID and Client Secret into **`backend/.env`** (never commit `.env` or paste secrets in chat):
   ```env
   GITHUB_CLIENT_ID=your_client_id
   GITHUB_CLIENT_SECRET=your_client_secret
   ```
4. Restart the backend. Tokens are Fernet-encrypted and kept strictly server-side behind an `HttpOnly` signed session cookie.

## Full Stack with Docker Compose (PostgreSQL + Redis + Qdrant)

When Docker is installed, run from the project root:

```bash
docker compose up --build
```
