# SkillPath AI — API Documentation

Base URL: `http://127.0.0.1:8004`. Interactive docs: `/docs`. Errors use `{"detail": "..."}`.

## Health

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Status plus `ai_configured`, `tavily_configured`, `jsearch_configured`. |

## Conversations and chat

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/conversations` | List conversations with `thread_id` and `message_count`. |
| POST | `/api/conversations` | Create a conversation. |
| GET | `/api/conversations/{id}` | Conversation metadata and messages (with `citations` and `jobs`). |
| DELETE | `/api/conversations/{id}` | Delete conversation (`204`). |
| POST | `/api/chat` | Body `{"conversation_id": null, "message": "..."}`. Returns `conversation_id`, `thread_id`, `answer`, `citations`, `jobs`. `503` without `GEMINI_API_KEY`. |
| POST | `/api/chat/stream` | SSE events: `meta` (`conversation_id`, `thread_id`), `token`, `done` (`answer`, `citations`, `jobs`), `error`. |

## Career tools

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/roadmaps` | Body: `career` (2–200 chars), `current_level`, `hours_per_week` (1–60), `known_skills` (list). Returns saved roadmap with structured `content`: overview, estimated_duration, beginner/intermediate/advanced skills, projects, learning_sequence, caveats, disclaimer. `503` without key. |
| GET | `/api/roadmaps` | List saved roadmaps. |
| DELETE | `/api/roadmaps/{id}` | Delete roadmap (`204`). |
| POST | `/api/compare` | Body `{"skills": ["React","Angular"]}` (2–4 unique skills). Returns `skills` and Markdown `comparison`. `400` if fewer than two unique skills, `503` without key. |

## Jobs

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/jobs/search?skill=Python&location=India` | Optional `employment_type`, `experience_level`. Returns `source` (`live`/`cached`/`unavailable`), `results`, `error`. |
| GET | `/api/jobs/history` | Recent searches. |
| GET | `/api/saved-jobs` | List saved jobs. |
| POST | `/api/saved-jobs` | Body: `title`, `company`, `location`, `employment_type`, `description`, `apply_link` (`http`/`https` required), `source`. `400` for invalid links. |
| DELETE | `/api/saved-jobs/{id}` | Delete saved job (`204`). |

## Dashboard

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/dashboard` | Counts, recent conversations/searches/roadmaps and trending skills. |

## Example

```bash
curl -X POST http://127.0.0.1:8004/api/roadmaps \
  -H "Content-Type: application/json" \
  -d '{"career":"AI Engineer","current_level":"Beginner","hours_per_week":10,"known_skills":["Python"]}'
```
