from __future__ import annotations

import json
from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.routes.career import roadmap_out
from app.database import get_db
from app.models import Conversation, JobSearch, Message, Roadmap, SavedJob
from app.schemas import DashboardOut, TrendItem
from app.services.chat import conversation_out

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=DashboardOut)
def dashboard(db: Session = Depends(get_db)):
    conversation_count = db.query(func.count(Conversation.id)).scalar() or 0
    total_questions = db.query(func.count(Message.id)).filter(Message.role == "user").scalar() or 0
    job_search_count = db.query(func.count(JobSearch.id)).scalar() or 0
    saved_jobs = db.query(func.count(SavedJob.id)).scalar() or 0
    roadmap_count = db.query(func.count(Roadmap.id)).scalar() or 0
    recent_conversations = db.query(Conversation).order_by(Conversation.updated_at.desc()).limit(6).all()
    recent_roadmaps = db.query(Roadmap).order_by(Roadmap.created_at.desc()).limit(6).all()

    search_rows = db.query(JobSearch).all()
    counter = Counter()
    for row in search_rows:
        if row.skill.strip():
            counter[row.skill.strip().lower()] += 1
    trending = [TrendItem(skill=skill, count=count) for skill, count in counter.most_common(8)]

    recent_searches = []
    for row in sorted(search_rows, key=lambda item: item.created_at, reverse=True)[:6]:
        try:
            count = len(json.loads(row.results_json or "[]"))
        except json.JSONDecodeError:
            count = 0
        recent_searches.append(
            {
                "id": row.id,
                "skill": row.skill,
                "location": row.location,
                "source": row.source,
                "result_count": count,
                "created_at": row.created_at,
            }
        )

    return DashboardOut(
        conversation_count=conversation_count,
        total_questions=total_questions,
        job_search_count=job_search_count,
        saved_jobs=saved_jobs,
        roadmap_count=roadmap_count,
        recent_conversations=[conversation_out(row) for row in recent_conversations],
        recent_searches=recent_searches,
        recent_roadmaps=[roadmap_out(row) for row in recent_roadmaps],
        trending_skills=trending,
    )
