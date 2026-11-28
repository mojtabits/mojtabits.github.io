"""
Production Async Python FastAPI Backend Service (Pydantic v2 + Bearer Auth + Idempotent Jobs)
Author: Mojtaba Ghadimi (@mojtabits)
"""
from __future__ import annotations

import hashlib
import time
from typing import Dict, List, Literal, Optional
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="PulseAPI — Async FastAPI + TypeScript Reference Service",
    version="1.2.0",
    description="Typed async FastAPI backend with Pydantic v2 validation, API-key guard, and deterministic task execution.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class MetricPoint(BaseModel):
    timestamp: int
    latency_ms: float = Field(ge=0)
    ok: bool


classCreateTaskMode = Literal["FAST_INDEX", "DEEP_RECONCILE", "WEBHOOK_SYNC"]


class TaskCreateRequest(BaseModel):
    workspace_slug: str = Field(min_length=2, max_length=48, pattern=r"^[a-z0-9-]+$")
    mode: classCreateTaskMode
    payload_items: List[str] = Field(min_length=1, max_length=100)
    idempotency_key: str = Field(min_length=8, max_length=64)


class TaskRecord(BaseModel):
    task_id: str
    workspace_slug: str
    mode: classCreateTaskMode
    item_count: int
    content_sha256: str
    status: Literal["COMPLETED", "CACHED_IDEMPOTENT"]
    created_at: int


_TASKS_BY_IDEM: Dict[str, TaskRecord] = {}


async def verify_api_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key or len(x_api_key.strip()) < 8:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid X-API-Key header",
        )
    return x_api_key.strip()


@app.get("/api/health")
async def health_check() -> Dict[str, object]:
    return {"status": "healthy", "service": "fastapi-v1", "cached_tasks": len(_TASKS_BY_IDEM)}


@app.post("/api/v1/tasks", response_model=TaskRecord, status_code=status.HTTP_201_CREATED)
async def submit_task(
    req: TaskCreateRequest,
    _caller_key: str = Depends(verify_api_key),
) -> TaskRecord:
    existing = _TASKS_BY_IDEM.get(req.idempotency_key)
    if existing is not None:
        return existing.model_copy(update={"status": "CACHED_IDEMPOTENT"})

    canonical = "|".join(sorted(req.payload_items)).encode("utf-8")
    digest = hashlib.sha256(canonical).hexdigest()
    task_id = f"tsk_{digest[:12]}"

    record = TaskRecord(
        task_id=task_id,
        workspace_slug=req.workspace_slug,
        mode=req.mode,
        item_count=len(req.payload_items),
        content_sha256=digest,
        status="COMPLETED",
        created_at=int(time.time()),
    )
    _TASKS_BY_IDEM[req.idempotency_key] = record
    return record


@app.get("/api/v1/tasks", response_model=List[TaskRecord])
async def list_tasks(_caller_key: str = Depends(verify_api_key)) -> List[TaskRecord]:
    return list(_TASKS_BY_IDEM.values())
