# SkillPath AI — Environment Configuration

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Never commit real `.env` files.

## Back end

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For AI features | empty | Gemini key for chat, roadmaps and comparison. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model name. |
| `TAVILY_API_KEY` | Optional | empty | Enables the Tavily web-search tool in the agent. |
| `RAPIDAPI_KEY` | For live jobs | empty | RapidAPI key for JSearch. |
| `JSEARCH_COUNTRY` | No | `in` | Country code sent to JSearch. |
| `SKILLPATH_DATABASE_URL` | No | `sqlite:///./data/skillpath.db` | SQLAlchemy database URL. |
| `SKILLPATH_CHECKPOINT_DB` | No | `./data/skillpath_checkpoints.db` | LangGraph checkpoint SQLite path. Read by `Settings.checkpoint_db` (alias also accepts `CHECKPOINT_DB`). |
| `CORS_ORIGINS` | No | `http://localhost:5176,http://127.0.0.1:5176` | Allowed browser origins. |

## Front end

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | No | `http://127.0.0.1:8004` | Back-end base URL. Never put secrets in `VITE_*` values. |

## Notes

- This project does not use MCP.
- Roadmap progress checkboxes are stored in browser `localStorage` under `skillpath-progress-{roadmap_id}`.
- Get Gemini keys from Google AI Studio, Tavily keys from tavily.com, and JSearch keys from RapidAPI.

## Verification

```bash
curl http://127.0.0.1:8004/api/health
# {"status":"ok","app":"SkillPath AI","ai_configured":true,"tavily_configured":false,"jsearch_configured":false}
```

During QA the `SKILLPATH_CHECKPOINT_DB` mapping was fixed so custom paths are respected; a regression test now checks `Settings.checkpoint_db`.
