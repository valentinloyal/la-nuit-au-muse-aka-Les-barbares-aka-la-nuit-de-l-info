from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials
from postgrest.exceptions import APIError
from supabase import Client

from auth import CurrentAccount, bearer, current_account
from database import get_privileged_supabase

from .models import BidRequest, BidResult, Board, Prediction, ProposalRequest


def private_cache(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(prefix="/api/predictions", tags=["predictions"], dependencies=[Depends(private_cache)])
Database = Annotated[Client, Depends(get_privileged_supabase)]


def optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UUID | None:
    return current_account(credentials).id if credentials else None


def call(db: Client, function: str, **parameters):
    try:
        return db.rpc(function, parameters).execute().data
    except APIError as error:
        if error.code == "PGRST202":
            raise HTTPException(503, "prediction_schema_unavailable") from error
        raise


@router.get("", response_model=Board)
def board(db: Database, user: Annotated[UUID | None, Depends(optional_user)]):
    return call(db, "prediction_board", p_user_id=str(user) if user else None)


@router.post("", response_model=Prediction, status_code=201)
def propose(request: ProposalRequest, account: CurrentAccount, db: Database):
    return call(
        db, "propose_prediction", p_user_id=str(account.id), p_theme=request.theme,
        p_title=request.title, p_description=request.description,
        p_idempotency_key=str(request.idempotency_key),
    )


@router.post("/{prediction_id}/bids", response_model=BidResult)
def bid(prediction_id: UUID, request: BidRequest, account: CurrentAccount, db: Database):
    return call(
        db, "bid_prediction", p_user_id=str(account.id), p_prediction_id=str(prediction_id),
        p_amount=request.amount, p_idempotency_key=str(request.idempotency_key),
    )
