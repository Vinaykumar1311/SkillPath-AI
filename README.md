# SkillPath AI — AI Career Guidance

SkillPath AI upgrades the Skill Map Agent notebook into a complete career planning application. It uses a LangGraph-backed agent with persistent SQLite checkpoints, Tavily research, JSearch live jobs, learning roadmaps, skill comparison and a career dashboard. It does **not** use MCP.

## Problem statement

Learners often know the skill they want to learn but not the path, the time needed or the live job demand. SkillPath AI combines a memory-enabled career chat, web research, live job search, structured learning roadmaps and skill comparison in one workspace. It keeps conversation context in SQLite checkpoints and labels AI estimates and job sources honestly.

## Features implemented

- **AI career chat**: streaming responses, Markdown rendering, source citations, job cards, conversation history and delete conversation.
- **Persistent memory**: LangGraph `create_agent` with `SqliteSaver` checkpointing. Each conversation has a unique `thread_id`, so context survives application restarts.
- **Skill research**: Tavily search tool for demand, trends and salary context; the agent cites source links.
- **Live job search**: JSearch API with skill, location, employment type and experience level filters. Results are labeled `live`, `cached` or `unavailable`.
- **Career roadmap generator**: structured JSON roadmap with beginner/intermediate/advanced skills, projects, learning sequence, duration and caveats. Every roadmap includes an AI-generated estimate disclaimer.
- **Interactive roadmap progress**: learning timeline with checkboxes saved in browser localStorage.
- **Skill comparison**: compare two to four skills with a Markdown table, strengths, trade-offs and typical roles.
- **Dashboard**: real counts, trending searched skills chart, recent conversations, roadmaps and job searches.
- **Saved items**: saved jobs and roadmap overview.
- **UI**: light/dark Notion/Linear-inspired workspace with responsive layout, empty states and error states.

## Architecture

```mermaid
flowchart LR
  UI[React 19 + Vite + Tailwind] --> API[FastAPI]
  API --> Agent[LangGraph Agent]
  Agent --> Gemini[Google Gemini]
  Agent --> Tavily[Tavily Search]
  Agent --> JSearch[JSearch RapidAPI]
  Agent --> Checkpoint[(SQLite checkpoints)]
  API --> DB[(SQLite app data)]
  API --> Career[Roadmap + Compare service]
  Career --> Gemini
```

## Technology stack

- Back end: Python 3.11+, FastAPI, SQLAlchemy, SQLite, LangChain, LangGraph, `langgraph-checkpoint-sqlite`, `langchain-google-genai`, `langchain-tavily`, `httpx`.
- Front end: React 19, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide icons, React Markdown, highlight.js.
- Tests: pytest with FastAPI TestClient; AI and job API calls are mocked in tests.

## Project structure

```text
04-AI-SKILL-MAP-AGENT/
├── backend/
│   ├── app/
│   │   ├── api/routes/
│   │   ├── services/agent.py
│   │   ├── services/chat.py
│   │   ├── services/jsearch.py
│   │   ├── services/llm.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/pages/
│   ├── src/api.ts
│   ├── src/App.tsx
│   └── .env.example
├── docs/screenshots/
└── .env.example
```

## Local setup

### Back end

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # add keys
uvicorn app.main:app --reload --port 8004
```

### Front end

```bash
cd frontend
npm install
cp .env.example .env             # optional: VITE_API_URL
npm run dev
```

Open `http://127.0.0.1:5176`.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | empty | Gemini key for chat, roadmap and comparison. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Gemini model name. |
| `TAVILY_API_KEY` | empty | Tavily web research key. |
| `RAPIDAPI_KEY` | empty | RapidAPI key for JSearch live jobs. |
| `JSEARCH_COUNTRY` | `in` | Country code for JSearch. |
| `SKILLPATH_DATABASE_URL` | `sqlite:///./data/skillpath.db` | App database URL. |
| `SKILLPATH_CHECKPOINT_DB` | `./data/skillpath_checkpoints.db` | LangGraph checkpoint database path. |
| `CORS_ORIGINS` | `http://localhost:5176,http://127.0.0.1:5176` | Allowed front-end origins. |

The front end uses `VITE_API_URL` (default `http://127.0.0.1:8004`).

## API endpoints

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check and configured key flags. |
| GET/POST | `/api/conversations` | List or create conversations. |
| GET/DELETE | `/api/conversations/{id}` | Read or delete a conversation. |
| POST | `/api/chat` | Non-streaming career chat answer. |
| POST | `/api/chat/stream` | SSE streaming chat (`meta`, `token`, `done`, `error` events). |
| GET | `/api/jobs/search` | Live, cached or unavailable job search with filters. |
| GET | `/api/jobs/history` | Job search history. |
| GET/POST | `/api/saved-jobs` | List or save a job. |
| DELETE | `/api/saved-jobs/{id}` | Delete a saved job. |
| POST | `/api/roadmaps` | Generate and save a career roadmap. |
| GET | `/api/roadmaps` | List saved roadmaps. |
| DELETE | `/api/roadmaps/{id}` | Delete a roadmap. |
| POST | `/api/compare` | Compare two to four skills. |
| GET | `/api/dashboard` | Dashboard counts, trending skills and recent activity. |

Interactive API docs: `http://127.0.0.1:8004/docs`.

## Testing

```bash
cd backend
python -m pytest -q
```

Observed result: **16 passed**. Tests mock the LangGraph agent and cover chat persistence, streaming, missing-key 503, roadmap create/list/delete, skill comparison, live/cached jobs, saved jobs, dashboard data, SQLite file persistence across a fresh connection, CORS origin checks, the `SKILLPATH_CHECKPOINT_DB` settings alias, and retry-policy tests (transient 503 retried, permanent 401 not retried, bounded jittered backoff).

Front end check:

```bash
cd frontend
npm run build
```

Observed result: TypeScript check and production Vite build passed.

### Live verification

With real credentials, the running app was verified for streaming chat, conversational memory recall across turns, Tavily citations, JSearch live jobs, roadmap generation and skill comparison. See `TEST_REPORT.md`. One transient upstream Gemini 503 interrupted a mid-stream response; the next request succeeded. No fake fallback answer is produced.

## QA note: checkpoint path

During QA, `SKILLPATH_CHECKPOINT_DB` was not read by the settings model, so the default path was always used. This is fixed in `backend/app/config.py` with an alias for `SKILLPATH_CHECKPOINT_DB` and a regression test now verifies the mapping. LangGraph checkpoint persistence across a simulated restart was also verified with `SqliteSaver`.

## Important implementation decisions

- **Model:** `gemini-3.5-flash-lite` is the default because `gemini-2.5-flash` is not available to new Google AI Studio keys.
- **Streaming memory:** the streaming agent uses `AsyncSqliteSaver` with `aiosqlite`; the sync `SqliteSaver` does not implement async methods and failed during streaming. Both shared checkpoint connections are closed on application shutdown.
- **Retries:** roadmap and comparison calls retry transient 429/5xx errors up to 3 attempts with bounded exponential backoff and jitter. The LangChain chat model uses `max_retries=3`. A stream that fails after tokens were sent cannot be safely replayed without duplicating text; the client receives an honest `error` event and can retry.
- **JSearch:** uses `/search-v2` and reads jobs from `data.data.jobs`, labelled `live`; cached results are used on API failure, otherwise `unavailable` with the real message.
- **Progress storage:** roadmap progress checkboxes use browser `localStorage`, not the database, so progress does not sync across devices.
- **Lazy loading:** route pages are loaded with `React.lazy` and `Suspense`; the initial bundle is about 273 kB (87 kB gzip), with the chat and dashboard pages loaded on demand.
- **No authentication:** local single-user app; add authentication before public hosting.

## Notes on AI estimates

Roadmaps and comparisons are generated by the model. Roadmaps include an explicit disclaimer: “This roadmap is an AI-generated estimate.” The app does not invent salary statistics in the comparison prompt.

## Security notes

- API keys are read only from the back-end environment.
- Saved job links must be valid `http` or `https` URLs.
- Live, cached and unavailable job results are labeled separately.
- CORS is restricted to local front-end origins by default.
- This project intentionally has no MCP integration.

## Deployment

- **Back end**: deploy `backend/` to Render, Railway, Fly.io or a similar Python host. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Add all environment variables. Use a persistent disk for the SQLite database and checkpoint file, or switch to PostgreSQL plus a shared checkpointer for multi-instance deployment.
- **Front end**: deploy `frontend/` to Vercel, Netlify or Cloudflare Pages. Set `VITE_API_URL` and build with `npm run build`.
- Add the deployed front-end origin to `CORS_ORIGINS`.

## Screenshots

Screenshots were captured from the running app with Playwright (Chromium).

| Dashboard | Career roadmaps | Skill comparison result |
| --- | --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Roadmaps](docs/screenshots/main-feature.png) | ![Comparison](docs/screenshots/ai-result.png) |

| Chat result | Light theme | Mobile |
| --- | --- | --- |
| ![Chat result](docs/screenshots/chat-result.png) | ![Light theme](docs/screenshots/dashboard-alt-theme.png) | ![Mobile](docs/screenshots/mobile.png) |

More images: `docs/screenshots/mobile-menu.png`, `docs/screenshots/secondary-page.png`, plus earlier error-state captures `chat-error.png` and `roadmap-error.png`.

## More documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Features](docs/FEATURES.md)
- [Installation guide](docs/INSTALLATION.md)
- [API documentation](docs/API.md)
- [Environment configuration](docs/ENVIRONMENT.md)
- [Test report](TEST_REPORT.md)
- [Interview preparation](INTERVIEW_PREPARATION.md)
