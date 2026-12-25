# SkillPath AI — Test Report

Date: 2026-12-25
Ports: backend 8004, frontend 5176

## Automated back-end tests

```bash
cd backend
python -m pytest -q
```

Result: **16 passed** (12 original + 4 new retry-policy tests).

Coverage includes: health flags, chat persistence, streaming, missing-key 503, roadmap
create/list/delete, skill comparison, live/cached jobs, saved jobs, dashboard, SQLite
persistence, CORS origin checks, `SKILLPATH_CHECKPOINT_DB` settings alias, and:

- transient 503 errors are retried with bounded backoff;
- permanent 401 errors are not retried;
- successful retry after two transient failures;
- backoff delay is bounded (<= 4 s) and jittered.

## Front-end checks

```bash
cd frontend
npm run build
```

Result: TypeScript check and Vite production build passed. Route pages are lazy-loaded.
Initial bundle: `index-*.js` 168.46 kB (51.20 kB gzip) plus the shared 273.12 kB
(87.45 kB gzip) vendor chunk; chat chunk 189.64 kB (58.52 kB gzip); dashboard chunk
435.84 kB (125.90 kB gzip).

## Live API verification (real services)

| Check | Result |
| --- | --- |
| Streaming chat | 200, SSE `meta`/`token`/`done`, 1.78 s, TTFT 1.63 s, 475 chars |
| Non-streaming chat | 200, 2.8 s, 148 chars |
| Memory recall | Second turn recalled earlier name/career in the same thread |
| Roadmap generation | 201, 2.5 s, all 10 structured keys present |
| Skill comparison | 200, 9.59 s, 6065 chars, Markdown table |
| JSearch live jobs | 10 live results with apply links |
| Tavily search | Used by the agent; citations extracted |

One request hit an upstream Gemini 503 mid-stream after some tokens; the SSE connection
closed with an honest `error` event, and the next request succeeded. This is recorded
as a known upstream limitation, not hidden.

## Browser / screenshots

Headless Chromium captured `docs/screenshots/dashboard.png`,
`dashboard-alt-theme.png`, `main-feature.png` (saved roadmap),
`ai-result.png` (live Python vs SQL comparison), `chat-result.png`, `mobile.png`.

## Known limits

- A stream that fails after tokens were sent cannot be safely replayed without
  duplicate text; the client sees an error event and can retry.
- Intermittent upstream Gemini 503 can still occur after retries.
- Roadmap progress is stored in browser `localStorage`, not the database.
- No authentication; local single-user only.
- `gemini-2.5-flash` is unavailable to new keys; default is `gemini-3.5-flash-lite`.
