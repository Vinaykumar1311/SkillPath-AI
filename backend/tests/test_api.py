from __future__ import annotations

from app.services.jsearch import JobAPIError
from app.services.llm import AIConfigurationError


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["ai_configured"] is False


def test_chat_persists_conversation_and_jobs(client, fake_agent):
    response = client.post("/api/chat", json={"message": "What jobs can I get with Python?"})
    assert response.status_code == 200
    body = response.json()
    assert body["answer"].startswith("Hello career learner")
    assert body["citations"] == ["https://example.com/guide"]
    assert body["jobs"][0]["title"] == "ML Engineer"
    conversation_id = body["conversation_id"]
    assert body["thread_id"]

    detail = client.get(f"/api/conversations/{conversation_id}").json()
    assert detail["conversation"]["message_count"] == 2
    messages = detail["messages"]
    assert [message["role"] for message in messages] == ["user", "assistant"]
    assert messages[1]["jobs"][0]["apply_link"] == "https://jobs.example.com/ml"


def test_streaming_chat_sends_tokens_and_saves_message(client, fake_agent):
    response = client.post("/api/chat/stream", json={"message": "Is Python in demand?"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    text = response.text
    assert "event: token" in text
    assert "event: done" in text
    assert "career learner" in text

    conversations = client.get("/api/conversations").json()
    assert len(conversations) == 1
    detail = client.get(f"/api/conversations/{conversations[0]['id']}").json()
    assert detail["messages"][-1]["role"] == "assistant"
    assert "career learner" in detail["messages"][-1]["content"]


def test_chat_without_api_key_returns_503(client, monkeypatch):
    def missing_key(thread_id: str, message: str):
        raise AIConfigurationError("GEMINI_API_KEY is not configured on the server.")

    monkeypatch.setattr("app.services.chat.agent.run_chat", missing_key)
    response = client.post("/api/chat", json={"message": "Hello"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_roadmap_create_list_delete(client, monkeypatch):
    def fake_roadmap(career, current_level, hours_per_week, known_skills):
        return {
            "career": career,
            "overview": "A practical path.",
            "estimated_duration": "9-12 months (AI estimate)",
            "beginner_skills": ["Python"],
            "intermediate_skills": ["SQL"],
            "advanced_skills": ["MLOps"],
            "projects": ["API project"],
            "learning_sequence": ["Python", "SQL", "ML"],
            "caveats": ["Estimates only."],
            "disclaimer": "This roadmap is an AI-generated estimate.",
        }

    monkeypatch.setattr("app.api.routes.career.generate_roadmap", fake_roadmap)
    response = client.post(
        "/api/roadmaps",
        json={
            "career": "AI Engineer",
            "current_level": "Beginner",
            "hours_per_week": 10,
            "known_skills": ["Python"],
        },
    )
    assert response.status_code == 201
    body = response.json()
    assert body["content"]["disclaimer"].startswith("This roadmap")
    assert body["content"]["beginner_skills"] == ["Python"]

    listed = client.get("/api/roadmaps").json()
    assert len(listed) == 1
    assert client.delete(f"/api/roadmaps/{body['id']}").status_code == 204
    assert client.get("/api/roadmaps").json() == []


def test_compare_skills(client, monkeypatch):
    def fake_compare(skills):
        return "# Comparison\n\n| Skill | Notes |\n| --- | --- |\n| React | UI |"

    monkeypatch.setattr("app.api.routes.career.compare_skills", fake_compare)
    response = client.post("/api/compare", json={"skills": ["React", "Angular"]})
    assert response.status_code == 200
    assert "Comparison" in response.json()["comparison"]
    duplicate = client.post("/api/compare", json={"skills": ["React", "react"]})
    assert duplicate.status_code == 400


def test_roadmap_without_key_returns_503(client, monkeypatch):
    def missing_key(*args, **kwargs):
        raise AIConfigurationError("GEMINI_API_KEY is not configured on the server.")

    monkeypatch.setattr("app.api.routes.career.generate_roadmap", missing_key)
    response = client.post("/api/roadmaps", json={"career": "Data Scientist"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_jobs_search_live_then_cached(client, monkeypatch):
    def live_jobs(*args, **kwargs):
        return [
            {
                "title": "Data Analyst",
                "company": "Acme",
                "location": "Remote",
                "employment_type": "FULLTIME",
                "description": "Analyze data",
                "apply_link": "https://jobs.example.com/da",
                "source": "live",
            }
        ]

    monkeypatch.setattr("app.services.jsearch.search_jobs", live_jobs)
    first = client.get("/api/jobs/search", params={"skill": "SQL", "location": "India"}).json()
    assert first["source"] == "live"
    assert first["results"][0]["title"] == "Data Analyst"

    def failing_jobs(*args, **kwargs):
        raise JobAPIError("The live job API could not be reached.")

    monkeypatch.setattr("app.services.jsearch.search_jobs", failing_jobs)
    second = client.get("/api/jobs/search", params={"skill": "SQL", "location": "India"}).json()
    assert second["source"] == "cached"
    assert len(second["results"]) == 1


def test_saved_jobs_and_dashboard(client, fake_agent):
    client.post("/api/chat", json={"message": "Teach me about Python careers"})
    created = client.post(
        "/api/saved-jobs",
        json={
            "title": "Python Developer",
            "company": "Acme",
            "apply_link": "https://jobs.example.com/py",
            "source": "live",
        },
    )
    assert created.status_code == 201
    dashboard = client.get("/api/dashboard").json()
    assert dashboard["conversation_count"] == 1
    assert dashboard["total_questions"] == 1
    assert dashboard["saved_jobs"] == 1
    assert len(dashboard["recent_conversations"]) == 1
    assert client.delete(f"/api/saved-jobs/{created.json()['id']}").status_code == 204
