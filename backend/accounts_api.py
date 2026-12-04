from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from postgrest.exceptions import APIError
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator
from supabase import Client

from auth import CurrentAccount
from database import get_privileged_supabase
from wallet import WalletReason, WalletService

router = APIRouter(prefix="/api")
Database = Annotated[Client, Depends(get_privileged_supabase)]
PUBLIC_PROFILE_COLUMNS = "id,username,avatar_url"


class PublicProfile(BaseModel):
    id: UUID
    username: str | None
    avatar_url: str | None


class Balance(BaseModel):
    balance: int


class PrivateProfile(PublicProfile):
    email: str | None
    wallet: Balance


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: Annotated[str, Field(pattern=r"^[a-z0-9_-]{3,24}$")] | None = None
    avatar_url: HttpUrl | None = None

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value):
        if isinstance(value, str):
            value = value.strip()
            if value.isascii():
                return value.lower()
        return value


class Transaction(BaseModel):
    id: UUID
    amount: int
    type: WalletReason
    reference_id: UUID | None
    created_at: datetime


class TransactionPage(BaseModel):
    items: list[Transaction]
    next_cursor: str | None = None


def _get_profile(database: Client, user_id: UUID) -> PublicProfile:
    result = database.table("profiles").select(PUBLIC_PROFILE_COLUMNS).eq("id", str(user_id)).limit(1).execute()
    if not result.data:
        raise HTTPException(404, "profile_not_found")
    return PublicProfile.model_validate(result.data[0])


def _get_balance(database: Client, user_id: UUID) -> Balance:
    balance = WalletService(database).get_balance(user_id)
    if balance is None:
        raise HTTPException(404, "wallet_not_found")
    return Balance(balance=balance)


@router.get("/users/me", response_model=PrivateProfile)
def me(account: CurrentAccount, database: Database):
    profile = _get_profile(database, account.id)
    return PrivateProfile(**profile.model_dump(), email=account.email, wallet=_get_balance(database, account.id))


@router.patch("/users/me", response_model=PrivateProfile)
def update_me(update: ProfileUpdate, account: CurrentAccount, database: Database):
    changes = update.model_dump(mode="json", exclude_unset=True)
    if not changes:
        return me(account, database)

    changes["updated_at"] = datetime.now(timezone.utc).isoformat()
    try:
        result = (
            database.table("profiles").update(changes).eq("id", str(account.id))
            .select(PUBLIC_PROFILE_COLUMNS).execute()
        )
    except APIError as error:
        if error.code == "23505":
            raise HTTPException(409, "username_taken") from None
        raise
    if not result.data:
        raise HTTPException(404, "profile_not_found")
    return PrivateProfile(**result.data[0], email=account.email, wallet=_get_balance(database, account.id))


@router.get("/users/{id}", response_model=PublicProfile)
def public_profile(id: UUID, database: Database):
    return _get_profile(database, id)


@router.get("/wallet", response_model=Balance)
def wallet_balance(account: CurrentAccount, database: Database):
    return _get_balance(database, account.id)


def parse_history_cursor(cursor: str) -> tuple[datetime, UUID]:
    try:
        timestamp, transaction_id = cursor.split("|")
        date = datetime.fromisoformat(timestamp)
        if date.utcoffset() is None:
            raise ValueError
        return date.astimezone(timezone.utc), UUID(transaction_id)
    except (ValueError, OverflowError):
        raise HTTPException(422, "invalid_transaction_cursor") from None


@router.get("/wallet/transactions", response_model=TransactionPage)
def wallet_transactions(
    account: CurrentAccount, database: Database,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=80)] = None,
):
    before = parse_history_cursor(cursor) if cursor is not None else None
    rows = WalletService(database).get_transactions(account.id, limit + 1, before)
    items = [Transaction.model_validate(row) for row in rows[:limit]]
    next_cursor = f"{items[-1].created_at.isoformat()}|{items[-1].id}" if len(rows) > limit else None
    return TransactionPage(items=items, next_cursor=next_cursor)
