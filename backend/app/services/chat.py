from __future__ import annotations

import json
import logging
import uuid
from collections.abc import AsyncIterator

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Conversation, Message, utcnow
from app.schemas import ChatRequest, ConversationOut, MessageOut
from app.services import agent
from app.services.llm import AIConfigurationError

logger = logging.getLogger(__name__)


def conversation_out(conversation: Conversation) -> ConversationOut:
    return ConversationOut(
        id=conversation.id,
        thread_id=conversation.thread_id,
        title=conversation.title,
        created_at=conversation.created_at,
        updated_at=conversation.updated_at,
        message_count=len(conversation.messages),
    )


def message_out(message: Message) -> MessageOut:
    try:
        citations = json.loads(message.citations_json or "[]")
    except json.JSONDecodeError:
        citations = []
    try:
        jobs = json.loads(message.jobs_json or "[]")
    except json.JSONDecodeError:
        jobs = []
    return MessageOut(
        id=message.id,
        role=message.role,
        content=message.content,
        citations=citations,
        jobs=jobs,
        created_at=message.created_at,
    )


def prepare_chat(db: Session, payload: ChatRequest) -> Conversation:
    conversation: Conversation | None = None
    if payload.conversation_id is not None:
        conversation = db.get(Conversation, payload.conversation_id)
        if conversation is None:
            raise LookupError("Conversation not found.")
        conversation.updated_at = utcnow()
    else:
        title = payload.message.strip().replace("\n", " ")[:70] or "New career chat"
        conversation = Conversation(thread_id=uuid.uuid4().hex, title=title)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)

    db.add(Message(conversation_id=conversation.id, role="user", content=payload.message))
    db.commit()
    db.refresh(conversation)
    return conversation


def _save_assistant(conversation_id: int, answer: str, citations: list[str], jobs: list[dict]) -> None:
    db = SessionLocal()
    try:
        conversation = db.get(Conversation, conversation_id)
        if conversation is not None:
            conversation.updated_at = utcnow()
        db.add(
            Message(
                conversation_id=conversation_id,
                role="assistant",
                content=answer,
                citations_json=json.dumps(citations),
                jobs_json=json.dumps(jobs),
            )
        )
        db.commit()
    finally:
        db.close()


def generate_answer(db: Session, payload: ChatRequest) -> tuple[Conversation, dict]:
    conversation = prepare_chat(db, payload)
    result = agent.run_chat(conversation.thread_id, payload.message)
    answer = str(result.get("answer", "")).strip()
    citations = list(result.get("citations", []))
    jobs = list(result.get("jobs", []))
    db.add(
        Message(
            conversation_id=conversation.id,
            role="assistant",
            content=answer,
            citations_json=json.dumps(citations),
            jobs_json=json.dumps(jobs),
        )
    )
    db.commit()
    return conversation, {"answer": answer, "citations": citations, "jobs": jobs}


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


async def stream_chat_events(conversation_id: int, thread_id: str, message: str) -> AsyncIterator[str]:
    yield _sse("meta", {"conversation_id": conversation_id, "thread_id": thread_id})
    chunks: list[str] = []
    final: dict | None = None
    try:
        async for event in agent.astream_chat(thread_id, message):
            event_type = event.get("type")
            if event_type == "token":
                token = str(event.get("token", ""))
                if token:
                    chunks.append(token)
                    yield _sse("token", {"token": token})
            elif event_type == "error":
                yield _sse("error", {"message": str(event.get("message", "The career assistant failed."))})
                return
            elif event_type == "done":
                final = event
    except AIConfigurationError as exc:
        yield _sse("error", {"message": str(exc)})
        return
    except Exception:
        logger.exception("SkillPath chat stream failed")
        yield _sse("error", {"message": "The career assistant is temporarily unavailable. Please try again."})
        return

    if final is None:
        answer = "".join(chunks).strip()
        if not answer:
            yield _sse("error", {"message": "The assistant returned an empty response. Please try again."})
            return
        final = {"answer": answer, "citations": [], "jobs": []}

    answer = str(final.get("answer", "")).strip()
    citations = list(final.get("citations", []))
    jobs = list(final.get("jobs", []))
    try:
        _save_assistant(conversation_id, answer, citations, jobs)
    except Exception:
        logger.exception("Failed to save SkillPath assistant message")
    yield _sse(
        "done",
        {
            "conversation_id": conversation_id,
            "answer": answer,
            "citations": citations,
            "jobs": jobs,
        },
    )
