from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

_tmp = Path(tempfile.mkdtemp(prefix="skillpath-test-"))
os.environ["SKILLPATH_DATABASE_URL"] = f"sqlite:///{(_tmp / 'test.db').as_posix()}"
os.environ["SKILLPATH_CHECKPOINT_DB"] = (_tmp / "checkpoints.db").as_posix()
os.environ["GEMINI_API_KEY"] = ""
os.environ["TAVILY_API_KEY"] = ""
os.environ["RAPIDAPI_KEY"] = ""

from fastapi.testclient import TestClient  # noqa: E402

from app.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def reset_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def fake_agent(monkeypatch):
    async def fake_astream(thread_id: str, message: str):
        yield {"type": "token", "token": "Hello "}
        yield {"type": "token", "token": "career learner."}
        yield {
            "type": "done",
            "answer": "Hello career learner. Source: https://example.com/guide",
            "citations": ["https://example.com/guide"],
            "jobs": [],
        }

    def fake_run(thread_id: str, message: str) -> dict:
        return {
            "answer": "Hello career learner. Source: https://example.com/guide",
            "citations": ["https://example.com/guide"],
            "jobs": [
                {
                    "title": "ML Engineer",
                    "company": "Acme",
                    "location": "Remote",
                    "employment_type": "FULLTIME",
                    "description": "Build models",
                    "apply_link": "https://jobs.example.com/ml",
                    "source": "live",
                }
            ],
        }

    monkeypatch.setattr("app.services.chat.agent.run_chat", fake_run)
    monkeypatch.setattr("app.services.chat.agent.astream_chat", fake_astream)
    return True
