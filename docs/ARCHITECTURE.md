# SkillPath AI — Architecture

## System diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (http://127.0.0.1:5176)"]
    UI["React 19 + Vite + Tailwind"]
    Pages["Dashboard · Chat · Compare · Roadmaps · Jobs · Saved · Settings"]
    Progress["Roadmap progress (localStorage)"]
  end

  subgraph Backend["FastAPI (http://127.0.0.1:8004)"]
    API["/api routes"]
    Agent["LangGraph create_agent + Gemini"]
    Tools["Tools: Tavily (optional) + JSearch"]
    LLM["LLM service (roadmap + compare)"]
    ChatSvc["Chat service (SSE)"]
  end

  DB[("SQLite data/skillpath.db")]
  CP[("SQLite checkpoints data/skillpath_checkpoints.db")]
  Gemini["Google Gemini API"]
  Tavily["Tavily Search API"]
  JSearch["JSearch RapidAPI"]

  UI --> Pages
  Pages --> API
  Progress --> Pages
  API --> ChatSvc
  ChatSvc --> Agent
  Agent -->|thread_id| CP
  Agent --> Tools
  Agent --> Gemini
  Tools --> Tavily
  Tools --> JSearch
  API --> LLM
  LLM --> Gemini
  API --> DB
```

## Components

| Layer | Path | Responsibility |
| --- | --- | --- |
| Shell | `frontend/src/App.tsx` | Routing, responsive drawer, light/dark theme. |
| Chat | `frontend/src/pages/ChatPage.tsx` | Streaming chat, conversation history drawer, citations, job cards, save job. |
| Compare | `frontend/src/pages/ComparePage.tsx` | Compare 2–4 skills with presets and Markdown output. |
| Roadmaps | `frontend/src/pages/RoadmapsPage.tsx` | Generate roadmaps, show skills timeline, track progress in `localStorage`. |
| Jobs / Saved | `frontend/src/pages/JobsPage.tsx`, `SavedPage.tsx` | JSearch live/cached/unavailable labels, saved jobs and roadmap overview. |
| Agent | `backend/app/services/agent.py` | `create_agent` with tools, `SqliteSaver` checkpointer, streaming and citations/jobs extraction. |
| Chat service | `backend/app/services/chat.py` | Thread creation (`uuid4().hex`), message persistence, SSE events. |
| LLM service | `backend/app/services/llm.py` | Gemini calls for structured roadmaps and Markdown comparisons. |
| Config | `backend/app/config.py` | Reads `SKILLPATH_CHECKPOINT_DB` (with `CHECKPOINT_DB` fallback) for the checkpoint path. |

## Memory flow

1. Each conversation has a unique `thread_id`.
2. `_get_checkpointer()` opens `sqlite3` at `SKILLPATH_CHECKPOINT_DB` and runs `SqliteSaver.setup()`.
3. `create_agent(..., checkpointer=...)` stores LangGraph state per `thread_id`, so conversation context survives backend restarts.
4. The app database stores conversations, messages (with citations and job JSON), job searches, saved jobs and roadmaps.

## Security boundaries

- No MCP integration. API keys stay in the backend environment.
- Saved job links must be `http`/`https`.
- AI estimates carry an explicit disclaimer.
- CORS restricted to the configured local front-end origins.
- Model and provider errors return safe messages, never stack traces or keys.
