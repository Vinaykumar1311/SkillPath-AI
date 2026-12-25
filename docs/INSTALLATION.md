# SkillPath AI — Installation Guide

## Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm
- `GEMINI_API_KEY` for chat, roadmaps and comparisons
- `TAVILY_API_KEY` for web research (optional)
- `RAPIDAPI_KEY` (RapidAPI JSearch) for live jobs (optional)

## Back end (port 8004)

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt
cp .env.example .env             # add keys
python -m uvicorn app.main:app --host 127.0.0.1 --port 8004
```

Check: `curl http://127.0.0.1:8004/api/health`. API docs: `http://127.0.0.1:8004/docs`.

## Front end (port 5176)

```bash
cd frontend
npm install
cp .env.example .env             # optional: VITE_API_URL=http://127.0.0.1:8004
npm run dev -- --port 5176 --strictPort
```

Open `http://127.0.0.1:5176`.

## Tests and build

```bash
cd backend && python -m pytest -q        # 12 passed
cd frontend && npm run build             # tsc --noEmit + vite build
```

## Data files

- App database: `backend/data/skillpath.db` (`SKILLPATH_DATABASE_URL`).
- LangGraph checkpoints: `backend/data/skillpath_checkpoints.db` (`SKILLPATH_CHECKPOINT_DB`). The parent directory is created automatically.

## Reset local data

Stop the backend and delete `backend/data/skillpath.db` and `backend/data/skillpath_checkpoints.db`. Roadmap progress in the browser is cleared with site data/localStorage.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Chat/roadmap/compare returns 503 | Add `GEMINI_API_KEY` to `backend/.env` and restart. |
| Checkpoints land in the wrong place | Set `SKILLPATH_CHECKPOINT_DB` to an absolute or backend-relative path; the backend reads this variable at startup. |
| Job search shows `unavailable` | Add `RAPIDAPI_KEY` and restart. |
| CORS error | Add the front-end origin to `CORS_ORIGINS`. |
| Roadmap progress lost | Progress is stored per browser in `localStorage`; clearing site data removes it. |
