import os
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from accounts_api import Database
from auth import CurrentAccount

router = APIRouter(prefix="/api")
ActivityPage = Literal["site", "casino", "collection"]


class ActivityRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    session_id: UUID


class ActivityStart(ActivityRequest):
    page: ActivityPage


class ActivityHeartbeat(ActivityRequest):
    sequence: Annotated[int, Field(strict=True, ge=1, le=2**31 - 1)]


class ActivityStatus(BaseModel):
    session_id: UUID
    page: ActivityPage
    active: bool
    last_heartbeat: datetime
    accumulated_seconds: float
    rewarded_minutes: int
    heartbeat_sequence: int
    seconds_to_reward: int | None = None
    heartbeat_interval_seconds: int | None = None


def _max_gap() -> int:
    try:
        seconds = int(os.getenv("ACTIVITY_MAX_GAP_SECONDS", "30"))
    except ValueError:
        raise HTTPException(503, "activity_unavailable") from None
    if not 15 <= seconds <= 120:
        raise HTTPException(503, "activity_unavailable")
    return seconds


def _record(
    account: CurrentAccount, database: Database, session_id: UUID,
    action: Literal["start", "heartbeat", "stop"], page: ActivityPage | None = None,
    sequence: int | None = None,
):
    gap = _max_gap()
    status = database.rpc("record_wallet_activity", {
        "p_user_id": str(account.id),
        "p_session_id": str(session_id),
        "p_action": action,
        "p_page": page,
        "p_sequence": sequence,
        "p_max_gap_seconds": gap,
    }).execute().data
    return {**status, "heartbeat_interval_seconds": min(15, gap - 2)}


@router.post("/activity/start", response_model=ActivityStatus)
@router.post("/wallet/activity/start", response_model=ActivityStatus, include_in_schema=False)
def start_activity(payload: ActivityStart, account: CurrentAccount, database: Database):
    return _record(account, database, payload.session_id, "start", page=payload.page)


@router.post("/activity/heartbeat", response_model=ActivityStatus)
@router.post("/wallet/activity/heartbeat", response_model=ActivityStatus, include_in_schema=False)
def activity_heartbeat(payload: ActivityHeartbeat, account: CurrentAccount, database: Database):
    return _record(account, database, payload.session_id, "heartbeat", sequence=payload.sequence)


@router.post("/activity/stop", response_model=ActivityStatus)
@router.post("/wallet/activity/stop", response_model=ActivityStatus, include_in_schema=False)
def stop_activity(payload: ActivityRequest, account: CurrentAccount, database: Database):
    return _record(account, database, payload.session_id, "stop")
