from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Conversation
from app.schemas import ChatRequest, ChatResponse, ConversationOut, MessageOut
from app.services import chat as chat_service
from app.services.llm import AIConfigurationError, AIOutputError

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(db: Session = Depends(get_db)):
    rows = db.query(Conversation).order_by(Conversation.updated_at.desc()).all()
    return [chat_service.conversation_out(row) for row in rows]


@router.post("/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(db: Session = Depends(get_db)):
    conversation = chat_service.prepare_chat(db, ChatRequest(message="New career chat"))
    return chat_service.conversation_out(conversation)


@router.get("/conversations/{conversation_id}")
def get_conversation(conversation_id: int, db: Session = Depends(get_db)):
    conversation = db.get(Conversation, conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return {
        "conversation": chat_service.conversation_out(conversation).model_dump(),
        "messages": [chat_service.message_out(message).model_dump() for message in conversation.messages],
    }


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: int, db: Session = Depends(get_db)):
    conversation = db.get(Conversation, conversation_id)
    if conversation is None:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    db.delete(conversation)
    db.commit()


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest, db: Session = Depends(get_db)):
    try:
        conversation, result = chat_service.generate_answer(db, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIOutputError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Career assistant request failed")
        raise HTTPException(status_code=502, detail="The career assistant could not complete the request.") from exc
    return ChatResponse(
        conversation_id=conversation.id,
        thread_id=conversation.thread_id,
        answer=result["answer"],
        citations=result["citations"],
        jobs=result["jobs"],
    )


@router.post("/chat/stream")
def chat_stream(payload: ChatRequest, db: Session = Depends(get_db)):
    try:
        conversation = chat_service.prepare_chat(db, payload)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    generator = chat_service.stream_chat_events(conversation.id, conversation.thread_id, payload.message)
    return StreamingResponse(generator, media_type="text/event-stream")
