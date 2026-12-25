from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class OrmModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ConversationOut(BaseModel):
    id: int
    thread_id: str
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    citations: list[str] = []
    jobs: list[dict] = []
    created_at: datetime


class ChatRequest(BaseModel):
    conversation_id: int | None = None
    message: str = Field(min_length=1, max_length=12000)


class ChatResponse(BaseModel):
    conversation_id: int
    thread_id: str
    answer: str
    citations: list[str] = []
    jobs: list[dict] = []


class JobOut(BaseModel):
    title: str
    company: str = ""
    location: str = ""
    employment_type: str = ""
    description: str = ""
    apply_link: str = ""
    source: str = "live"


class JobSearchResponse(BaseModel):
    source: str
    results: list[JobOut] = []
    error: str = ""
    skill: str = ""
    location: str = ""


class JobSearchHistoryItem(OrmModel):
    id: int
    skill: str
    location: str
    employment_type: str
    experience_level: str
    source: str
    result_count: int = 0
    created_at: datetime


class SavedJobCreate(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    company: str = ""
    location: str = ""
    employment_type: str = ""
    description: str = ""
    apply_link: str = Field(min_length=1)
    source: str = "live"


class SavedJobOut(OrmModel):
    id: int
    title: str
    company: str
    location: str
    employment_type: str
    description: str
    apply_link: str
    source: str
    saved_at: datetime


class RoadmapRequest(BaseModel):
    career: str = Field(min_length=2, max_length=200)
    current_level: str = Field(default="Beginner", max_length=80)
    hours_per_week: int = Field(default=10, ge=1, le=60)
    known_skills: list[str] = []


class RoadmapOut(BaseModel):
    id: int
    career: str
    current_level: str
    hours_per_week: int
    content: dict
    created_at: datetime


class CompareRequest(BaseModel):
    skills: list[str] = Field(min_length=2, max_length=4)


class CompareResponse(BaseModel):
    skills: list[str]
    comparison: str


class TrendItem(BaseModel):
    skill: str
    count: int


class DashboardOut(BaseModel):
    conversation_count: int
    total_questions: int
    job_search_count: int
    saved_jobs: int
    roadmap_count: int
    recent_conversations: list[ConversationOut] = []
    recent_searches: list[dict] = []
    recent_roadmaps: list[RoadmapOut] = []
    trending_skills: list[TrendItem] = []
