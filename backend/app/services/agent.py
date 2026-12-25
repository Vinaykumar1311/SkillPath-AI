from __future__ import annotations

import json
import logging
import re
import sqlite3
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any

from app.config import get_settings
from app.services import jsearch
from app.services.llm import AIConfigurationError, AIOutputError

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are a Skill-to-Career Mapping assistant that helps students understand skill demand "
    "and find matching job opportunities. Use the available search tools for industry demand, "
    "salary insights, career trends and live job listings. Present results in clean Markdown "
    "sections. Include source links for external research and application links for jobs. "
    "Do not invent job listings or statistics."
)

_checkpointer: Any = None
_checkpointer_path: str = ""
_async_checkpointer: Any = None
_async_checkpointer_path: str = ""
_async_conn: Any = None


def _get_checkpointer():
    global _checkpointer, _checkpointer_path
    from langgraph.checkpoint.sqlite import SqliteSaver

    path = get_settings().checkpoint_db
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    if _checkpointer is None or _checkpointer_path != path:
        conn = sqlite3.connect(path, check_same_thread=False)
        _checkpointer = SqliteSaver(conn)
        _checkpointer.setup()
        _checkpointer_path = path
    return _checkpointer


async def _get_async_checkpointer():
    global _async_checkpointer, _async_checkpointer_path, _async_conn

    path = get_settings().checkpoint_db
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    if _async_checkpointer is None or _async_checkpointer_path != path:
        import aiosqlite
        from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver

        _async_conn = await aiosqlite.connect(path)
        _async_checkpointer = AsyncSqliteSaver(_async_conn)
        await _async_checkpointer.setup()
        _async_checkpointer_path = path
    return _async_checkpointer


async def close_checkpointers() -> None:
    """Close the shared checkpoint connections during application shutdown."""
    global _checkpointer, _checkpointer_path, _async_checkpointer, _async_checkpointer_path, _async_conn
    if _async_conn is not None:
        try:
            await _async_conn.close()
        except Exception:
            logger.exception("Failed to close async checkpoint connection")
    if _checkpointer is not None:
        try:
            _checkpointer.conn.close()
        except Exception:
            logger.exception("Failed to close sync checkpoint connection")
    _checkpointer = None
    _checkpointer_path = ""
    _async_checkpointer = None
    _async_checkpointer_path = ""
    _async_conn = None


async def _build_agent_async():
    settings = get_settings()
    if not settings.gemini_api_key:
        raise AIConfigurationError("GEMINI_API_KEY is not configured on the server.")
    from langchain.agents import create_agent
    from langchain.chat_models import init_chat_model

    model = init_chat_model(
        f"google_genai:{settings.gemini_model}",
        api_key=settings.gemini_api_key,
        max_retries=3,  # SDK retries only transient 429/5xx responses.
    )
    checkpointer = await _get_async_checkpointer()
    return create_agent(
        model=model,
        tools=_build_tools(),
        system_prompt=SYSTEM_PROMPT,
        checkpointer=checkpointer,
    )


def _normalize_content(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text", "")))
            elif isinstance(block, str):
                parts.append(block)
        return "\n".join(part for part in parts if part).strip()
    return str(content or "").strip()


def _extract_urls(text: str) -> list[str]:
    seen: list[str] = []
    for url in re.findall(r"https?://[^\s)\]>\"']+", text or ""):
        cleaned = url.rstrip(".,;")
        if cleaned not in seen:
            seen.append(cleaned)
    return seen


def _build_tools() -> list[Any]:
    from langchain.tools import tool

    @tool
    def skill_search_jobs(skill: str, location: str, employment_type: str = "", experience_level: str = "") -> str:
        """Search live job listings with the JSearch API for a skill and location."""
        try:
            results = jsearch.search_jobs(skill, location, employment_type, experience_level)
        except Exception as exc:
            return json.dumps({"source": "unavailable", "error": str(exc), "results": []})
        return json.dumps({"source": "live", "results": results[:10]})

    tools: list[Any] = [skill_search_jobs]
    settings = get_settings()
    if settings.tavily_api_key:
        from langchain_tavily import TavilySearch

        tools.append(
            TavilySearch(
                max_results=5,
                search_depth="advanced",
                tavily_api_key=settings.tavily_api_key,
            )
        )
    return tools


def _make_callback(events: list[dict]):
    from langchain_core.callbacks import BaseCallbackHandler

    class ToolLogger(BaseCallbackHandler):
        def __init__(self) -> None:
            super().__init__()
            self.last_name = "tool"

        def on_tool_start(self, serialized: dict, input_str: str, **kwargs) -> None:
            name = (serialized or {}).get("name") or (serialized or {}).get("id") or "tool"
            self.last_name = str(name)
            events.append({"event": "tool_start", "tool_name": self.last_name, "detail": str(input_str)[:2000]})

        def on_tool_end(self, output: Any, **kwargs) -> None:
            events.append({"event": "tool_end", "tool_name": self.last_name, "detail": str(output)[:4000]})

        def on_tool_error(self, error: Exception, **kwargs) -> None:
            events.append({"event": "tool_error", "tool_name": self.last_name, "detail": str(error)[:1000]})

    return ToolLogger()


def _extract_jobs(events: list[dict]) -> list[dict]:
    jobs: list[dict] = []
    seen_links: set[str] = set()
    for event in events:
        if event.get("event") != "tool_end" or event.get("tool_name") != "skill_search_jobs":
            continue
        try:
            payload = json.loads(event.get("detail", ""))
        except (json.JSONDecodeError, TypeError):
            continue
        if not isinstance(payload, dict):
            continue
        for job in payload.get("results", []) or []:
            if not isinstance(job, dict):
                continue
            link = str(job.get("apply_link", ""))
            if not link or link in seen_links:
                continue
            seen_links.add(link)
            jobs.append(
                {
                    "title": str(job.get("title", "Untitled role")),
                    "company": str(job.get("company", "")),
                    "location": str(job.get("location", "")),
                    "employment_type": str(job.get("employment_type", "")),
                    "description": str(job.get("description", ""))[:500],
                    "apply_link": link,
                    "source": str(job.get("source", "live")),
                }
            )
    return jobs[:8]


def _build_agent():
    settings = get_settings()
    if not settings.gemini_api_key:
        raise AIConfigurationError("GEMINI_API_KEY is not configured on the server.")
    from langchain.agents import create_agent
    from langchain.chat_models import init_chat_model

    model = init_chat_model(
        f"google_genai:{settings.gemini_model}",
        api_key=settings.gemini_api_key,
        max_retries=3,  # SDK retries only transient 429/5xx responses.
    )
    return create_agent(
        model=model,
        tools=_build_tools(),
        system_prompt=SYSTEM_PROMPT,
        checkpointer=_get_checkpointer(),
    )


def _finalize(answer: str, events: list[dict]) -> dict:
    answer = answer.strip()
    if not answer:
        raise AIOutputError("The career assistant returned an empty response.")
    return {
        "answer": answer,
        "citations": _extract_urls(answer)[:25],
        "jobs": _extract_jobs(events),
    }


def run_chat(thread_id: str, message: str) -> dict:
    agent = _build_agent()
    events: list[dict] = []
    callback = _make_callback(events)
    response = agent.invoke(
        {"messages": [{"role": "user", "content": message}]},
        config={"configurable": {"thread_id": thread_id}, "callbacks": [callback]},
    )
    messages = response.get("messages", []) if isinstance(response, dict) else []
    answer = _normalize_content(messages[-1].content if messages else "")
    return _finalize(answer, events)


async def astream_chat(thread_id: str, message: str) -> AsyncIterator[dict]:
    from langchain_core.messages import AIMessageChunk

    agent = await _build_agent_async()
    events: list[dict] = []
    callback = _make_callback(events)
    chunks: list[str] = []
    try:
        async for item in agent.astream(
            {"messages": [{"role": "user", "content": message}]},
            config={"configurable": {"thread_id": thread_id}, "callbacks": [callback]},
            stream_mode="messages",
        ):
            if isinstance(item, tuple) and len(item) == 2:
                chunk, metadata = item
            else:
                continue
            if isinstance(chunk, AIMessageChunk):
                text = _normalize_content(chunk.content)
                if text:
                    chunks.append(text)
                    yield {"type": "token", "token": text}
    except AIConfigurationError as exc:
        yield {"type": "error", "message": str(exc)}
        return
    except Exception:
        logger.exception("SkillPath streaming failed")
        yield {"type": "error", "message": "The career assistant is temporarily unavailable. Please try again."}
        return
    answer = "".join(chunks).strip()
    try:
        result = _finalize(answer, events)
    except AIOutputError as exc:
        yield {"type": "error", "message": str(exc)}
        return
    yield {"type": "done", **result}
