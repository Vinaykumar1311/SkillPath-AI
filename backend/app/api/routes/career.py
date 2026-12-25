from __future__ import annotations

import json
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Roadmap
from app.schemas import CompareRequest, CompareResponse, RoadmapOut, RoadmapRequest
from app.services.llm import (
    AIConfigurationError,
    AIOutputError,
    compare_skills,
    generate_roadmap,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["career"])


def roadmap_out(roadmap: Roadmap) -> RoadmapOut:
    try:
        content = json.loads(roadmap.content_json or "{}")
    except json.JSONDecodeError:
        content = {}
    return RoadmapOut(
        id=roadmap.id,
        career=roadmap.career,
        current_level=roadmap.current_level,
        hours_per_week=roadmap.hours_per_week,
        content=content,
        created_at=roadmap.created_at,
    )


@router.post("/roadmaps", response_model=RoadmapOut, status_code=status.HTTP_201_CREATED)
def create_roadmap(payload: RoadmapRequest, db: Session = Depends(get_db)):
    try:
        content = generate_roadmap(
            payload.career.strip(),
            payload.current_level.strip() or "Beginner",
            payload.hours_per_week,
            [skill.strip() for skill in payload.known_skills if skill.strip()],
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIOutputError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Roadmap generation failed")
        raise HTTPException(status_code=502, detail="The roadmap could not be generated.") from exc
    roadmap = Roadmap(
        career=payload.career.strip(),
        current_level=payload.current_level.strip() or "Beginner",
        hours_per_week=payload.hours_per_week,
        content_json=json.dumps(content),
    )
    db.add(roadmap)
    db.commit()
    db.refresh(roadmap)
    return roadmap_out(roadmap)


@router.get("/roadmaps", response_model=list[RoadmapOut])
def list_roadmaps(db: Session = Depends(get_db)):
    rows = db.query(Roadmap).order_by(Roadmap.created_at.desc()).all()
    return [roadmap_out(row) for row in rows]


@router.delete("/roadmaps/{roadmap_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_roadmap(roadmap_id: int, db: Session = Depends(get_db)):
    roadmap = db.get(Roadmap, roadmap_id)
    if roadmap is None:
        raise HTTPException(status_code=404, detail="Roadmap not found.")
    db.delete(roadmap)
    db.commit()


@router.post("/compare", response_model=CompareResponse)
def compare(payload: CompareRequest):
    skills: list[str] = []
    for skill in payload.skills:
        cleaned = skill.strip()
        if cleaned and cleaned.lower() not in {item.lower() for item in skills}:
            skills.append(cleaned)
    if len(skills) < 2:
        raise HTTPException(status_code=400, detail="Provide at least two different skills.")
    try:
        comparison = compare_skills(skills)
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except AIOutputError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Skill comparison failed")
        raise HTTPException(status_code=502, detail="The comparison could not be generated.") from exc
    return CompareResponse(skills=skills, comparison=comparison)
