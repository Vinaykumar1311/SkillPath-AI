from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import career, chat, dashboard, health, jobs
from app.config import get_settings
from app.database import init_db
from app.services.agent import close_checkpointers


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield
    await close_checkpointers()


settings = get_settings()
app = FastAPI(
    title="SkillPath AI API",
    description="LangGraph career assistant with persistent memory, roadmaps, comparison and live jobs.",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (health.router, chat.router, jobs.router, career.router, dashboard.router):
    app.include_router(router, prefix="/api")
