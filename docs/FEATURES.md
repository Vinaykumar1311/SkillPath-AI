# SkillPath AI — Features

Built from the Skill Map Agent notebook. Preserves the LangGraph agent with tools and thread memory and upgrades it to a career planning workspace with persistent SQLite checkpoints. It does not use MCP.

## Feature status

| Feature | Status | Notes |
| --- | --- | --- |
| LangGraph agent | Verified with mocks; live model call not verified | Uses `create_agent` with `init_chat_model` and `SqliteSaver`. |
| Conversational memory / checkpoints | Verified with a local LangGraph + SqliteSaver QA script across a simulated restart | SQLite tables `checkpoints` and `writes` created; state and history persisted. |
| Streaming responses (SSE) | Error path verified live in browser/API; token streaming verified with mocks | Missing key sends `event: error` with a clear message. |
| Tavily research | Implemented; live call not verified | Tool added only when `TAVILY_API_KEY` is set. |
| JSearch live jobs | Verified unavailable labeling live; live results with mocks | `live`/`cached`/`unavailable` labels in UI and API. |
| Career roadmap | Error path verified live; mocked tests cover create/list/delete | Includes disclaimer "This roadmap is an AI-generated estimate." |
| Progress tracking | Implemented; browser UI not verified with a generated roadmap | Timeline checkboxes persist in `localStorage` per roadmap. Needs `GEMINI_API_KEY` to generate a roadmap for an end-to-end check. |
| Skill comparison | Error path verified live; mocked tests cover success and validation | Compares 2–4 skills; duplicate names rejected with 400. |
| Saved jobs / items | Verified live in browser and API | Rejects non-http(s) links; delete in UI. |
| Conversation history | Verified live | Conversation list/create/delete; history drawer below desktop width. |
| Dashboard | Verified live | Counts, trending searched skills chart, recent conversations, roadmaps and searches. |
| Light/dark theme | Verified live | Persists after reload. |
| Responsive layout | Verified live | Mobile drawer navigation and chat drawers, no horizontal overflow. |

## Known limits

- AI chat, roadmap and comparison need `GEMINI_API_KEY`.
- Roadmap progress is stored in the browser `localStorage`, not in the backend database, so it does not sync across browsers or devices.
- Checkpoint database path uses `SKILLPATH_CHECKPOINT_DB` (fixed during QA; previously ignored).
- There is no authentication; this is a single-user local workspace.
