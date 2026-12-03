import os
from dataclasses import dataclass
from typing import Annotated
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase_auth.errors import AuthApiError, AuthError, AuthInvalidJwtError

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
        auth = get_supabase().auth
        verified = auth.get_claims(token)
        if not verified:
            raise unauthorized()

        claims = verified["claims"]
        audience = claims.get("aud")
        audiences = audience if isinstance(audience, list) else [audience]
        subject = claims.get("sub")
        if claims.get("iss") != issuer or "authenticated" not in audiences or not subject:
            raise unauthorized()
        try:
            user_id = UUID(subject)
        except ValueError:
            raise unauthorized() from None

        email = claims.get("email")
        header = verified["headers"]
        if header["alg"] != "HS256" and "kid" in header:
            # get_claims already calls get_user for legacy tokens. Keep the same
            # server-side session check for tokens validated locally with JWKS.
            response = auth.get_user(token)
            if not response or not response.user or response.user.id != str(user_id):
                raise unauthorized()
            email = response.user.email
    except AuthInvalidJwtError:
        raise unauthorized() from None
    except AuthApiError as error:
        if error.status in (400, 401, 403, 422) or error.code == "user_not_found":
            raise unauthorized() from None
        raise HTTPException(503, "auth_unavailable") from None
    except (AuthError, httpx.RequestError, SupabaseConfigurationError, ValueError):
        raise HTTPException(503, "auth_unavailable") from None

    return Account(user_id, email if isinstance(email, str) else None)


CurrentAccount = Annotated[Account, Depends(current_account)]
