from datetime import datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query
from postgrest.exceptions import APIError
from pydantic import BaseModel

from accounts_api import Database, parse_history_cursor
from auth import CurrentAccount

from .models import Action, Bet, GameId, Outcome
from .rules import GAMES, InvalidPlay, act, expire, game_options, multiplier, play

router = APIRouter(prefix="/api/casino")
MILLISECOND = timedelta(milliseconds=1)
PUBLIC_COLUMNS = "id,game,stake,status,result,payout,created_at,finished_at,version"


class Round(BaseModel):
    id: UUID
    game: GameId
    stake: int
    status: Literal["RUNNING", "COMPLETED", "EXPIRED"]
    result: dict
    payout: int
    created_at: datetime
    finished_at: datetime | None
    version: int


class History(BaseModel):
    items: list[Round]
    next_cursor: str | None


def metadata(game: GameId) -> dict:
    item = GAMES[game]
    data = {
        "id": game, "name": item.name, "category": item.category, "description": item.description,
        "rules": item.rules, "persistent": item.persistent,
    }
    if game == "slots":
        data["combinations"] = [
            {"label": "Trois identiques", "probability": "3/27", "return": "5×"},
            {"label": "Exactement deux identiques", "probability": "18/27", "return": "1×"},
            {"label": "Tous différents", "probability": "6/27", "return": "0×"},
        ]
    return data


@router.get("/games")
def games():
    return [metadata(game) for game in GAMES]


@router.get("/games/{game}")
def game_details(game: GameId):
    return metadata(game)


def _outcome_params(outcome: Outcome) -> dict:
    return {
        "p_result": outcome.result, "p_private": outcome.private, "p_payout": outcome.payout,
        "p_status": outcome.status, "p_duration_ms": outcome.duration_ms,
    }


def _snapshot(database: Database, user: UUID, id: UUID | None = None, game: GameId | None = None) -> dict | None:
    return database.rpc("casino_snapshot", {
        "p_user_id": str(user), "p_round_id": str(id) if id else None, "p_game": game,
    }).execute().data


def _update(database: Database, user: UUID, row: dict, outcome: Outcome, action: Action | None = None) -> dict:
    return database.rpc("casino_update", {
        "p_user_id": str(user), "p_id": row["id"], "p_version": row["version"],
        "p_action_id": str(action.operation_id) if action else None,
        "p_action": action.action if action else None, "p_expiring": action is None,
        **_outcome_params(outcome),
    }).execute().data


def _server_time(row: dict) -> datetime:
    return datetime.fromisoformat(row["server_time"])


def _past_deadline(row: dict) -> bool:
    return _server_time(row) >= datetime.fromisoformat(row["deadline"])


def _elapsed_ms(row: dict) -> int:
    elapsed = _server_time(row) - datetime.fromisoformat(row["created_at"])
    return elapsed // MILLISECOND



def _current(database: Database, user: UUID, row: dict) -> dict:
    for _ in range(3):
        if row["status"] != "RUNNING":
            return row
        if not _past_deadline(row):
            if row["game"] == "crash":
                return {**row, "result": {"multiplier": multiplier(_elapsed_ms(row))}}
            return row
        try:
            return _update(database, user, row, expire(row["game"], row["result"], row["private_state"]))
        except APIError as error:
            if error.code not in ("MC004", "MC005"):
                raise
            row = _snapshot(database, user, UUID(row["id"]))
            if row is None:
                raise HTTPException(404, "game_not_found") from None
    raise HTTPException(409, "game_state_changed")


def _new_round(game: GameId, bet: Bet, account: CurrentAccount, database: Database, *, persistent: bool):
    if GAMES[game].persistent != persistent:
        raise HTTPException(400, "invalid_game_mode")
    try:
        options = game_options(game, bet.options)
        outcome = play(game, bet.stake, options)
    except InvalidPlay as error:
        raise HTTPException(422, str(error)) from None
    if persistent:
        running = _snapshot(database, account.id, game=game)
        if running:
            _current(database, account.id, running)
    return database.rpc("casino_create", {
        "p_user_id": str(account.id), "p_id": str(bet.operation_id), "p_game": game, "p_stake": bet.stake,
        "p_options": options, **_outcome_params(outcome),
    }).execute().data


@router.post("/games/{game}/play", response_model=Round)
def play_game(game: GameId, bet: Bet, account: CurrentAccount, database: Database):
    return _new_round(game, bet, account, database, persistent=False)


@router.post("/games/{game}/start", response_model=Round)
def start_game(game: GameId, bet: Bet, account: CurrentAccount, database: Database):
    return _new_round(game, bet, account, database, persistent=True)


@router.get("/games/{game}/active", response_model=Round | None)
def active_game(game: GameId, account: CurrentAccount, database: Database):
    row = _snapshot(database, account.id, game=game)
    return _current(database, account.id, row) if row else None


@router.get("/sessions/{id}", response_model=Round)
def read_session(id: UUID, account: CurrentAccount, database: Database):
    row = _snapshot(database, account.id, id)
    if row is None:
        raise HTTPException(404, "game_not_found")
    return _current(database, account.id, row)


@router.post("/sessions/{id}/action", response_model=Round)
def action_session(id: UUID, payload: Action, account: CurrentAccount, database: Database):
    row = _snapshot(database, account.id, id)
    if row is None:
        raise HTTPException(404, "game_not_found")
    # Check replays before the status check so a repeated terminal action returns its original result.
    replay = (database.table("casino_actions").select("action,response").eq("user_id", str(account.id))
              .eq("round_id", str(id)).eq("id", str(payload.operation_id)).limit(1).execute().data)
    if replay:
        if replay[0]["action"] != payload.action:
            raise HTTPException(409, "idempotency_conflict")
        return replay[0]["response"]
    if row["status"] != "RUNNING":
        raise HTTPException(409, "game_finished")
    if _past_deadline(row):
        return _current(database, account.id, row)
    try:
        outcome = act(row["game"], row["stake"], row["result"], row["private_state"],
                      payload.action, _elapsed_ms(row))
    except InvalidPlay as error:
        raise HTTPException(400, str(error)) from None
    try:
        return _update(database, account.id, row, outcome, payload)
    except APIError as error:
        if error.code == "MC004":
            return read_session(id, account, database)
        raise


@router.get("/history", response_model=History)
def history(
    account: CurrentAccount, database: Database,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=80)] = None,
    game: GameId | None = None,
):
    query = database.table("casino_rounds").select(PUBLIC_COLUMNS).eq("user_id", str(account.id))
    if game:
        query = query.eq("game", game)
    if cursor:
        timestamp, id = parse_history_cursor(cursor)
        date = timestamp.isoformat()
        query = query.or_(f"created_at.lt.{date},and(created_at.eq.{date},id.lt.{id})")
    rows = query.order("created_at", desc=True).order("id", desc=True).limit(limit + 1).execute().data
    items = []
    for row in rows[:limit]:
        if row["status"] == "RUNNING":
            snapshot = _snapshot(database, account.id, UUID(row["id"]))
            if snapshot:
                row = _current(database, account.id, snapshot)
        items.append(Round.model_validate(row))
    next_cursor = f"{items[-1].created_at.isoformat()}|{items[-1].id}" if len(rows) > limit else None
    return History(items=items, next_cursor=next_cursor)
