from __future__ import annotations

import json
import re

from app.services.retry import call_with_retry


class AIConfigurationError(RuntimeError):
    pass


class AIOutputError(RuntimeError):
    pass


def _client():
    from app.config import get_settings

    settings = get_settings()
    if not settings.gemini_api_key:
        raise AIConfigurationError("GEMINI_API_KEY is not configured on the server.")
    from google import genai

    return genai.Client(api_key=settings.gemini_api_key)


def generate_text(
    system_instruction: str,
    prompt: str,
    max_tokens: int = 2500,
    json_output: bool = False,
) -> str:
    from app.config import get_settings
    from google.genai import types

    settings = get_settings()
    client = _client()
    config_args: dict = {
        "system_instruction": system_instruction,
        "temperature": 0.35,
        "max_output_tokens": max_tokens,
    }
    if json_output:
        config_args["response_mime_type"] = "application/json"
    response = call_with_retry(
        lambda: client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(**config_args),
        ),
        max_attempts=3,
    )
    candidates = getattr(response, "candidates", None) or []
    finish_reason = getattr(candidates[0], "finish_reason", None) if candidates else None
    if getattr(finish_reason, "name", str(finish_reason)) == "MAX_TOKENS":
        raise AIOutputError("The model response reached the output limit. Try a shorter request.")
    text = getattr(response, "text", "") or ""
    if not text.strip():
        raise AIOutputError("The model returned an empty response.")
    return text.strip()


def extract_json(text: str) -> dict:
    cleaned = text.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", cleaned, flags=re.DOTALL)
    if fenced:
        cleaned = fenced.group(1).strip()
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise AIOutputError("The model response was not valid JSON.")
    try:
        data = json.loads(cleaned[start : end + 1])
    except json.JSONDecodeError as exc:
        raise AIOutputError("The model response was not valid JSON.") from exc
    if not isinstance(data, dict):
        raise AIOutputError("The model response was not a JSON object.")
    return data


def _string_list(value) -> list[str]:
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if isinstance(value, str):
        return [value.strip()] if value.strip() else []
    return []


ROADMAP_SYSTEM = (
    "You are a career roadmap planner. Return only a valid JSON object with keys: "
    "overview (string), estimated_duration (string), beginner_skills (list of strings), "
    "intermediate_skills (list of strings), advanced_skills (list of strings), "
    "projects (list of strings), learning_sequence (list of strings), caveats (list of strings). "
    "All recommendations are AI-generated estimates. Be practical and avoid guarantees."
)


def generate_roadmap(career: str, current_level: str, hours_per_week: int, known_skills: list[str]) -> dict:
    known = ", ".join(known_skills) if known_skills else "none"
    prompt = (
        f"Career goal: {career}\nCurrent level: {current_level}\n"
        f"Study time: {hours_per_week} hours per week\nKnown skills: {known}\n\n"
        "Create a learning roadmap with beginner, intermediate and advanced skills, projects, "
        "learning sequence, estimated duration and caveats. Label estimates clearly."
    )
    data = extract_json(generate_text(ROADMAP_SYSTEM, prompt, max_tokens=4000, json_output=True))
    return {
        "career": career,
        "overview": str(data.get("overview", "")).strip(),
        "estimated_duration": str(data.get("estimated_duration", "")).strip(),
        "beginner_skills": _string_list(data.get("beginner_skills")),
        "intermediate_skills": _string_list(data.get("intermediate_skills")),
        "advanced_skills": _string_list(data.get("advanced_skills")),
        "projects": _string_list(data.get("projects")),
        "learning_sequence": _string_list(data.get("learning_sequence")),
        "caveats": _string_list(data.get("caveats")),
        "disclaimer": "This roadmap is an AI-generated estimate. Adjust it to your background and local job market.",
    }


COMPARE_SYSTEM = (
    "You are a career skills analyst. Compare the requested skills in Markdown. Include a "
    "comparison table, strengths, trade-offs, typical roles, learning difficulty, and when to choose each. "
    "Do not invent salary statistics. If uncertain, say so."
)


def compare_skills(skills: list[str]) -> str:
    prompt = "Compare these skills for a learner choosing a career path: " + ", ".join(skills)
    return generate_text(COMPARE_SYSTEM, prompt, max_tokens=3000)
