from datetime import datetime
from enum import StrEnum
from uuid import UUID

from supabase import Client


class WalletReason(StrEnum):
    ACTIVITY_REWARD = "activity_reward"
    GAME_REWARD = "game_reward"
    GAME_STAKE = "game_stake"
    COLLECTION_PURCHASE = "collection_purchase"
    EVENT_VOTE = "event_vote"


class InvalidWalletOperation(ValueError):
    pass


class WalletService:
    def __init__(self, client: Client):
        self.client = client

    def get_balance(self, user_id: UUID) -> int | None:
        result = self.client.table("wallets").select("balance").eq("user_id", str(user_id)).limit(1).execute()
        return result.data[0]["balance"] if result.data else None

    def credit(
        self, user_id: UUID, amount: int, reason: WalletReason, idempotency_key: str,
        reference_id: UUID | None = None,
    ) -> dict:
        if reason not in (WalletReason.ACTIVITY_REWARD, WalletReason.GAME_REWARD):
            raise InvalidWalletOperation("invalid_wallet_operation")
        return self._apply(user_id, amount, "credit", reason, idempotency_key, reference_id)

    def debit(
        self, user_id: UUID, amount: int, reason: WalletReason, idempotency_key: str,
        reference_id: UUID | None = None,
    ) -> dict:
        if reason not in (WalletReason.GAME_STAKE, WalletReason.COLLECTION_PURCHASE, WalletReason.EVENT_VOTE):
            raise InvalidWalletOperation("invalid_wallet_operation")
        return self._apply(user_id, amount, "debit", reason, idempotency_key, reference_id)

    def _apply(
        self, user_id: UUID, amount: int, direction: str, reason: WalletReason,
        idempotency_key: str, reference_id: UUID | None,
    ) -> dict:
        if (
            type(amount) is not int or not 1 <= amount <= 2**63 - 1
            or not isinstance(reason, WalletReason)
            or not isinstance(idempotency_key, str) or not 1 <= len(idempotency_key) <= 128
        ):
            raise InvalidWalletOperation("invalid_wallet_operation")
        return self.client.rpc("apply_wallet_transaction", {
            "p_user_id": str(user_id),
            "p_amount": amount,
            "p_direction": direction,
            "p_type": reason.value,
            "p_idempotency_key": idempotency_key,
            "p_reference_id": str(reference_id) if reference_id else None,
        }).execute().data

    def get_transactions(
        self, user_id: UUID, limit: int, cursor: tuple[datetime, UUID] | None = None,
    ) -> list[dict]:
        query = self.client.table("transactions").select("id,amount,type,reference_id,created_at")
        query = query.eq("user_id", str(user_id))
        if cursor:
            timestamp, transaction_id = cursor
            date = timestamp.isoformat()
            query = query.or_(f"created_at.lt.{date},and(created_at.eq.{date},id.lt.{transaction_id})")
        return query.order("created_at", desc=True).order("id", desc=True).limit(limit).execute().data
