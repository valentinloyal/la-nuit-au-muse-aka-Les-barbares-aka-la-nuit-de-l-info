from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from postgrest.exceptions import APIError
from supabase import Client

from database import get_privileged_supabase


class CaseRepository:
    def __init__(self, client: Annotated[Client, Depends(get_privileged_supabase)]):
        self.client = client

    def read(self, function: str, user_id: UUID | None, **parameters):
        try:
            return self.client.rpc(function, {
                "p_user_id": str(user_id) if user_id else None,
                **parameters,
            }).execute().data
        except APIError as error:
            if error.code == "PGRST202":
                raise HTTPException(503, "case_schema_unavailable") from error
            raise
