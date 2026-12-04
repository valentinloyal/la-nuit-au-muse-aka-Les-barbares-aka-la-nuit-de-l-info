import os
from functools import lru_cache
from pathlib import Path

import httpx
from dotenv import load_dotenv
from supabase import Client, ClientOptions, create_client

load_dotenv(Path(__file__).with_name(".env"), override=False)


class SupabaseConfigurationError(Exception):
    pass


def supabase_url() -> str:
    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    if not url:
        raise SupabaseConfigurationError()
    return url


def _create_stateless_client(key: str | None) -> Client:
    if not key:
        raise SupabaseConfigurationError()
    url = supabase_url()
    if not url.startswith(("https://", "http://")):
        raise SupabaseConfigurationError()
    return create_client(
        url,
        key,
        ClientOptions(
            auto_refresh_token=False,
            persist_session=False,
            httpx_client=httpx.Client(timeout=5.0),
        ),
    )


@lru_cache
def get_supabase() -> Client:
    return _create_stateless_client(
        os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    )


@lru_cache
def get_privileged_supabase() -> Client:
    public_key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    secret_key = os.getenv("SUPABASE_SECRET_KEY") or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if secret_key == public_key:
        raise SupabaseConfigurationError()
    return _create_stateless_client(secret_key)
