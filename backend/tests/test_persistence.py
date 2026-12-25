from __future__ import annotations

import os

from sqlalchemy import create_engine, text

from app import database
from app.config import get_settings


def test_checkpoint_db_env_variable_is_used():
    expected = os.environ["SKILLPATH_CHECKPOINT_DB"]
    assert get_settings().checkpoint_db == expected
    assert get_settings().checkpoint_db != "./data/skillpath_checkpoints.db"


def test_sqlite_file_persists_chat_and_saved_jobs(client, fake_agent):
    response = client.post("/api/chat", json={"message": "Persist this career conversation"})
    assert response.status_code == 200
    conversation_id = response.json()["conversation_id"]
    assert (
        client.post(
            "/api/saved-jobs",
            json={"title": "Persisted role", "company": "Acme", "apply_link": "https://jobs.example.com/persisted"},
        ).status_code
        == 201
    )

    database.engine.dispose()
    fresh_engine = create_engine(database.engine.url, future=True)
    try:
        with fresh_engine.connect() as connection:
            messages = connection.execute(
                text("SELECT COUNT(*) FROM messages WHERE conversation_id = :id"),
                {"id": conversation_id},
            ).scalar_one()
            jobs = connection.execute(text("SELECT COUNT(*) FROM saved_jobs WHERE title = 'Persisted role'")).scalar_one()
    finally:
        fresh_engine.dispose()
    assert messages == 2
    assert jobs == 1


def test_cors_allows_local_origin_and_rejects_unknown(client):
    allowed = client.get("/api/health", headers={"Origin": "http://127.0.0.1:5176"})
    assert allowed.headers.get("access-control-allow-origin") == "http://127.0.0.1:5176"
    blocked = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert blocked.headers.get("access-control-allow-origin") is None
