import os
from dataclasses import dataclass
from time import time
from typing import Annotated
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase_auth.errors import AuthApiError, AuthError

from database import SupabaseConfigurationError, get_supabase, supabase_url

bearer = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class Account:
    id: UUID
    email: str | None


def unauthorized() -> HTTPException:
    return HTTPException(401, "invalid_access_token", headers={"WWW-Authenticate": "Bearer"})


def current_account(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> Account:
    if credentials is None or any(character.isspace() for character in credentials.credentials):
        raise unauthorized()

    token = credentials.credentials
    try:
        issuer = os.getenv("SUPABASE_AUTH_ISSUER") or f"{supabase_url()}/auth/v1"
        response = get_supabase().auth.get_user(token)
    except AuthApiError as error:
        if error.status in (400, 401, 403, 422) or error.code == "user_not_found":
            raise unauthorized() from None
        raise HTTPException(503, "auth_unavailable") from None
    except (AuthError, httpx.RequestError, SupabaseConfigurationError, ValueError):
        raise HTTPException(503, "auth_unavailable") from None

    if response is None or response.user is None:
        raise unauthorized()
    try:
        # GoTrue has verified the signature of these exact bytes with get_user.
        claims = jwt.decode(token, options={"verify_signature": False})
        user_id = UUID(response.user.id)
        subject = UUID(claims["sub"])
        expires_at = claims["exp"]
        audience = claims["aud"]
        if (
            claims["iss"] != issuer
            or not (audience == "authenticated" or isinstance(audience, list) and "authenticated" in audience)
            or type(expires_at) is not int
            or expires_at <= time()
            or user_id != subject
        ):
            raise unauthorized()
    except (KeyError, ValueError, TypeError, AttributeError, jwt.InvalidTokenError):
        raise unauthorized() from None

    return Account(user_id, response.user.email)


CurrentAccount = Annotated[Account, Depends(current_account)]
