# SkillPath AI — Interview Preparation

Based on the actual source code in `04-AI-SKILL-MAP-AGENT`.

## 1. Problem statement

A learner may know the target role but not the learning path, the time needed or the live
job demand. Generic chat tools forget context and give unstructured advice. SkillPath AI
provides a memory-enabled career chat, web research, live job search, structured
roadmaps, skill comparison and a dashboard, with clear labels for AI estimates and job
data sources.

## 2. Why the project was developed

The original Skill Map Agent notebook was a single-turn agent. This project adds a full
workspace: LangGraph conversational memory persisted in SQLite, streaming answers,
Tavily research, JSearch live jobs, saved roadmaps with progress tracking, comparison
and an honest error model.

## 3. Architecture

- **Front end:** React 19 + TypeScript + Vite + Tailwind. Lazy-loaded pages: dashboard,
  chat, compare skills, career roadmaps, jobs, saved, settings.
- **API:** FastAPI routers for health, chat, jobs, career, dashboard.
- **Agent:** `app/services/agent.py` builds a LangGraph/LangChain `create_agent` with
  tools (`skill_search_jobs`, conditional `TavilySearch`) and a checkpointer.
- **LLM helper:** `app/services/llm.py` handles roadmap generation and comparison with
  JSON mode and retries.
- **Data:** SQLite via SQLAlchemy (`Conversation`, `Message`, `Roadmap`, `JobSearch`,
  `SavedJob`) plus a separate SQLite file for LangGraph checkpoints.

## 4. Technology choices

- **LangGraph + `langgraph-checkpoint-sqlite`:** gives each conversation a `thread_id`
  with persistent message state.
- **`AsyncSqliteSaver` + `aiosqlite`:** the streaming path needs async checkpoint
  methods. The sync `SqliteSaver` raises `NotImplementedError` for async methods.
- **google-genai for roadmap/compare:** direct control of JSON mode, token limits and
  retry classification.
- **Tavily + JSearch:** web research and live jobs with explicit live/cached/unavailable
  labels.
- **React.lazy:** route-level code splitting keeps the initial JS small.
- **localStorage for roadmap progress:** simple, private, no extra schema; the trade-off
  is no cross-device sync.

## 5. Back-end workflow

1. `POST /api/chat/stream` calls `prepare_chat` to get or create a `Conversation` with a
   UUID `thread_id` and save the user message.
2. `stream_chat_events` calls `agent.astream_chat(thread_id, message)`.
3. `astream_chat` builds the async agent, streams `AIMessageChunk` content as token
   events, extracts citations and job cards, and yields `done`.
4. `chat.py` saves the assistant message with citations/jobs JSON and emits SSE `done`.
5. `POST /api/roadmaps` calls `generate_roadmap`; `POST /api/compare` calls
   `compare_skills`.
6. Jobs routes use `jsearch.search_and_cache` with live/cached/unavailable labels.

## 6. AI integration

- Model `gemini-3.5-flash-lite` with `max_retries=3` on the LangChain chat model.
- `call_with_retry` wraps direct `generate_content` calls for roadmap and comparison:
  3 attempts, bounded backoff 0.5–4 s with jitter, only transient errors.
- Tools: `skill_search_jobs` catches errors and returns `{source: unavailable, error}`;
  `TavilySearch` is added only when `TAVILY_API_KEY` is set.
- Roadmap uses JSON mode and validates keys: overview, estimated_duration,
  beginner/intermediate/advanced skills, projects, learning_sequence, caveats, plus a
  fixed disclaimer.
- Comparison uses a Markdown prompt that forbids inventing salary statistics.

## 7. Database design

- `Conversation`: id, thread_id (unique), title, created_at, updated_at, messages.
- `Message`: id, conversation_id, role, content, citations_json, jobs_json, created_at.
- `Roadmap`: id, career, current_level, hours_per_week, content_json, created_at.
- `JobSearch`: search parameters, source, results_json, error, created_at.
- `SavedJob`: job fields with validated http/https apply link and source.
- Checkpoints use `SKILLPATH_CHECKPOINT_DB` (default `./data/skillpath_checkpoints.db`).
- `close_checkpointers()` closes the shared sync and async connections on shutdown.

## 8. Important algorithms and concepts

- **Persistent memory:** LangGraph saves graph state per `thread_id`; each request uses
  the same thread, so follow-up questions see earlier turns.
- **Streaming filter:** `astream_chat` reads `stream_mode="messages"` and yields only
  `AIMessageChunk` text, then `_finalize` extracts URLs and job cards.
- **Job extraction:** `_extract_jobs` parses `skill_search_jobs` tool-end payloads,
  de-duplicates by apply link and returns up to 8 jobs.
- **URL extraction:** regex `https?://...`, trimmed of trailing punctuation, max 25.
- **Retry with jitter:** `min(4, 0.5 * 2^attempt) * random(0.5..1.0)`.
- **Deduped skill comparison validation:** duplicate skills (case-insensitive) are
  removed; fewer than two unique skills returns 400.

## 9. API communication

- Front end uses `VITE_API_URL` (default `http://127.0.0.1:8004`).
- Chat streams SSE events: `meta`, `token`, `done` (with answer, citations, jobs), `error`.
- Roadmap/compare return JSON.
- Jobs search returns `{source, results, error}`; saved jobs validate `apply_link`.
- Health endpoint exposes only boolean configuration flags.

## 10. Error handling

- Missing key → `AIConfigurationError` → 503.
- Invalid/empty output or token-limit hit → `AIOutputError` → 502.
- Stream errors before completion → `error` SSE event; partial answer is not saved.
- Generic failures are logged with `logger.exception` and return a short message.
- Job API failure → cached results or `unavailable` with the real message.
- A failed stream cannot be safely retried after tokens were sent; the user can retry.

## 11. Security considerations

- Keys only in backend env; `.env` ignored by Git.
- Saved job links must be http/https with a host; front end uses `noopener noreferrer`.
- CORS explicit origin list.
- Checkpoint DB path comes from trusted env; directory is created if missing.
- Prompts warn against inventing statistics; roadmaps always carry a disclaimer.
- **Public hosting blocker:** no authentication, no rate limits.

## 12. Technical challenges

1. The original streaming path failed because sync `SqliteSaver` lacks async methods.
2. `SKILLPATH_CHECKPOINT_DB` was ignored because the settings field lacked an alias.
3. Streaming and persistence must not duplicate messages on errors.
4. Upstream Gemini 503 appeared intermittently, sometimes mid-stream.
5. Balancing persistent memory with small requests and simple setup.

## 13. Solutions implemented

1. Switched the streaming agent to `AsyncSqliteSaver` with `aiosqlite`; the sync agent
   still uses `SqliteSaver`. Both connections close at shutdown.
2. Added `AliasChoices("SKILLPATH_CHECKPOINT_DB", "CHECKPOINT_DB")` and a regression test.
3. Assistant messages are saved once after the stream; errors emit SSE `error` only.
4. Added retries for direct Gemini calls and `max_retries=3` on the LangChain model;
   mid-stream failures are reported honestly instead of hidden.
5. Checkpoints are stored per `thread_id` in a separate SQLite file.

## 14. Limitations

- Mid-stream 503 cannot be retried without risking duplicate text.
- Roadmap progress is in browser `localStorage`, so it does not sync across devices.
- SQLite + in-process background work suit a single instance.
- No authentication or quotas.
- `gemini-2.5-flash` unavailable to new keys; default is `gemini-3.5-flash-lite`.
- Token usage is not returned by the API.

## 15. Future improvements

- Add authentication and per-user isolation.
- Move roadmap progress to the database with user accounts.
- Stream tool progress and support cancellation.
- Add token usage and cost tracking.
- Add durable task/JSearch caching policies and Postgres for scale.

## Realistic interview questions and answers

**Q: How does SkillPath remember previous messages?**
A: Each `Conversation` has a UUID `thread_id`. LangGraph's checkpointer stores graph state
keyed by that thread. `astream_chat` passes `{"configurable": {"thread_id": thread_id}}`,
so follow-up turns reload the same state.

**Q: Why did streaming fail with the original checkpointer?**
A: The original code used `SqliteSaver`, which implements only sync methods. The async
agent calls `aget_tuple`/`aput` during `astream`, so it raised `NotImplementedError`. The
fix was `AsyncSqliteSaver` backed by `aiosqlite`.

**Q: Why keep both sync and async checkpointers?**
A: `POST /api/chat` uses a sync `agent.invoke` path while `/api/chat/stream` uses
`agent.astream`. Two cached instances fit the existing architecture without forcing a
rewrite. Both close at shutdown to release SQLite connections.

**Q: How did you fix the checkpoint path bug?**
A: Pydantic settings did not map `SKILLPATH_CHECKPOINT_DB` to the `checkpoint_db` field.
We added `validation_alias=AliasChoices("SKILLPATH_CHECKPOINT_DB", "CHECKPOINT_DB")` and
a regression test.

**Q: Where do retries apply?**
A: Direct Gemini calls for roadmaps and comparisons use `call_with_retry` with 3 attempts
and bounded jittered backoff. The LangChain chat model is created with `max_retries=3`.
Only transient status codes are considered; 401/403 are not retried.

**Q: Why not retry a failed stream?**
A: After tokens are sent, the user already sees text. Replaying would duplicate it. The
stream emits an `error` event, nothing partial is saved, and the user can send a new
message.

**Q: How are job cards attached to chat answers?**
A: `_extract_jobs` reads `tool_end` events for `skill_search_jobs`, parses the JSON
payload, removes duplicate apply links and keeps up to 8 jobs. They are stored in
`Message.jobs_json` and streamed in the `done` event.

**Q: How do you avoid duplicate skills in comparison?**
A: `compare` strips each skill and keeps the first occurrence case-insensitively. If
fewer than two unique skills remain, it returns HTTP 400.

**Q: What are the trade-offs of storing progress in localStorage?**
A: It is simple and avoids a schema and auth requirement, but progress is per browser and
does not sync. Moving it server-side needs user accounts.

**Q: How does the frontend stay fast?**
A: `React.lazy` splits pages. The entry chunk is about 168 kB (51 kB gzip) plus a shared
273 kB (87 kB gzip) vendor chunk; chat, dashboard and other pages load on demand.

**Q: What would you do before public deployment?**
A: Add authentication and authorization, rate limiting, HTTPS, Postgres and a shared
checkpointer, secret management, monitoring, and explicit handling for cancelled streams.
