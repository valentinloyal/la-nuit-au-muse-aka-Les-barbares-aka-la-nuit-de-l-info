from typing import Annotated
from uuid import UUID

from fastapi import Depends
from supabase import Client

from database import get_privileged_supabase


class CaseRepository:
    def __init__(self, client: Annotated[Client, Depends(get_privileged_supabase)]):
        self.client = client

    def read(self, function: str, user_id: UUID | None, **parameters):
        return self.client.rpc(function, {
            "p_user_id": str(user_id) if user_id else None,
            **parameters,
        }).execute().data
