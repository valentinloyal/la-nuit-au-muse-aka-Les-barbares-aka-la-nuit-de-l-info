import json
from time import time
from uuid import UUID

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

import database
from main import app
from wallet import InvalidWalletOperation, WalletReason, WalletService

USER = "bb271944-21a4-4a43-9921-744ecb6ab739"
OTHER = "b9ac3a2a-a553-4d9b-8b2a-aa0f7b19ef28"
ISSUER = "https://museum.example/auth/v1"
KEY = "test-signing-key-with-at-least-32-bytes"
ASYMMETRIC_KEY = ec.generate_private_key(ec.SECP256R1())
KEY_ID = "test-signing-key"
EMAIL = "private@example.test"


def token(*, asymmetric=False, key=None, kid=KEY_ID, **claims):
    base = {"sub": USER, "iss": ISSUER, "aud": "authenticated", "exp": int(time()) + 600, "email": EMAIL}
    if asymmetric:
        return jwt.encode(base | claims, key or ASYMMETRIC_KEY, algorithm="ES256", headers={"kid": kid})
    return jwt.encode(base | claims, key or KEY, algorithm="HS256")


def headers(access_token=None):
    return {"Authorization": f"Bearer {access_token or token()}"}


@pytest.fixture
def api(monkeypatch, request):
    options = getattr(request, "param", {})
    monkeypatch.setenv("SUPABASE_URL", "https://museum.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "public-test")
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "private-test")
    monkeypatch.delenv("SUPABASE_AUTH_ISSUER", raising=False)
    monkeypatch.setenv("ACTIVITY_MAX_GAP_SECONDS", "30")
    requests = []
    clients = []
    create = database.create_client

    def upstream(req):
        requests.append(req)
        path = req.url.path
        if path == "/auth/v1/.well-known/jwks.json":
            assert req.headers["apikey"] == "public-test"
            if options.get("jwks_offline"):
                return httpx.Response(503, json={"msg": "internal signing service"})
            jwk = jwt.algorithms.ECAlgorithm.to_jwk(ASYMMETRIC_KEY.public_key(), as_dict=True)
            return httpx.Response(200, json={"keys": [jwk | {"kid": KEY_ID, "alg": "ES256"}]})
        if path == "/auth/v1/user":
            assert req.headers["apikey"] == "public-test"
            if options.get("offline"):
                raise httpx.ReadTimeout("internal upstream address", request=req)
            try:
                access = req.headers["authorization"].removeprefix("Bearer ")
                if jwt.get_unverified_header(access)["alg"] == "ES256":
                    claims = jwt.decode(access, ASYMMETRIC_KEY.public_key(), algorithms=["ES256"], audience="authenticated")
                else:
                    claims = jwt.decode(access, KEY, algorithms=["HS256"], options={"verify_aud": False})
            except jwt.InvalidTokenError:
                return httpx.Response(403, json={"msg": "internal signing details"})
            if options.get("revoked") or claims["sub"] == OTHER:
                return httpx.Response(403, json={"msg": "session missing"})
            return httpx.Response(200, json={
                "id": USER, "email": EMAIL, "aud": "authenticated",
                "app_metadata": {}, "user_metadata": {}, "created_at": "2026-01-01T10:00:00Z",
            })

        assert req.headers["apikey"] == "private-test"
        assert req.headers["authorization"] == "Bearer private-test"
        if path == "/rest/v1/profiles":
            assert req.url.params["select"] == "id,username,avatar_url"
            if options.get("missing"):
                return httpx.Response(200, json=[])
            user = req.url.params["id"].removeprefix("eq.")
            profile = {"id": user, "username": "lucas", "avatar_url": None}
            if req.method == "PATCH":
                assert user == USER
                if options.get("conflict"):
                    return httpx.Response(409, json={"code": "23505", "message": "internal constraint"})
                changes = json.loads(req.content)
                assert set(changes) <= {"username", "avatar_url", "updated_at"}
                profile.update(changes)
            return httpx.Response(200, json=[profile])
        if path == "/rest/v1/wallets":
            assert req.url.params["user_id"] == f"eq.{USER}"
            return httpx.Response(200, json=[{"balance": 0}])
        if path == "/rest/v1/transactions":
            assert req.url.params["user_id"] == f"eq.{USER}"
            assert req.url.params["order"] == "created_at.desc,id.desc"
            ids = [OTHER, USER]
            if "or" in req.url.params:
                assert f"id.lt.{OTHER}" in req.url.params["or"]
                ids = [USER]
            return httpx.Response(200, json=[
                {"id": item, "amount": 5, "type": "game_reward", "reference_id": None,
                 "created_at": "2026-01-01T10:00:00Z"}
                for item in ids
            ])
        if path == "/rest/v1/rpc/apply_wallet_transaction":
            payload = json.loads(req.content)
            assert payload["p_user_id"] == USER
            assert payload["p_amount"] == 5
            assert payload["p_direction"] == "credit"
            assert payload["p_type"] == "game_reward"
            return httpx.Response(200, json={"id": OTHER, "balance": 5})

        if path == "/rest/v1/rpc/record_wallet_activity":
            payload = json.loads(req.content)
            assert payload["p_user_id"] == USER
            assert payload["p_max_gap_seconds"] == 30
            if options.get("activity_busy"):
                return httpx.Response(400, json={"code": "MA001", "message": "internal details"})
            return httpx.Response(200, json={
                "session_id": payload["p_session_id"], "page": payload["p_page"] or "casino",
                "active": payload["p_action"] != "stop",
                "last_heartbeat": "2026-01-01T10:00:00Z", "accumulated_seconds": 0,
                "rewarded_minutes": 0, "heartbeat_sequence": payload["p_sequence"] or 0,
            })

        pytest.fail(f"unexpected upstream path: {path}")

    def client_factory(url, key, options):
        options.httpx_client.close()
        options.httpx_client = httpx.Client(transport=httpx.MockTransport(upstream))
        clients.append(options.httpx_client)
        return create(url, key, options)

    monkeypatch.setattr(database, "create_client", client_factory)
    database.get_supabase.cache_clear()
    database.get_privileged_supabase.cache_clear()
    with TestClient(app) as client:
        yield client, requests
    database.get_supabase.cache_clear()
    database.get_privileged_supabase.cache_clear()
    for client in clients:
        client.close()


@pytest.mark.parametrize("authorization", [
    None, "Basic x", "Bearer", "Bearer abc def", "Bearer invalid",
    f"Bearer {token(exp=1)}",
    f"Bearer {token(key='wrong-key-for-test-with-32-bytes')}",
    f"Bearer {jwt.encode({'sub': USER, 'exp': int(time()) + 60}, key='', algorithm='none')}",
])
def test_bad_token(api, authorization):
    client, sent = api
    response = client.get("/api/users/me", headers={} if authorization is None else {"Authorization": authorization})
    assert response.status_code == 401
    assert response.json() == {"detail": "invalid_access_token"}
    assert response.headers["WWW-Authenticate"] == "Bearer"
    assert all(req.url.path.startswith("/auth/") for req in sent)


@pytest.mark.parametrize("claims", [{"iss": "wrong"}, {"aud": "anon"}, {"sub": OTHER}, {"sub": "not-uuid"}])
def test_rejects_unexpected_verified_claims(api, claims):
    client, sent = api
    assert client.get("/api/users/me", headers=headers(token(**claims))).status_code == 401
    assert [req.url.path for req in sent] == ["/auth/v1/user"]


def test_asymmetric_jwt_validates_signature_and_session(api):
    client, sent = api
    response = client.get("/api/users/me", headers=headers(token(asymmetric=True)))
    assert response.status_code == 200
    assert response.json()["id"] == USER
    assert [req.url.path for req in sent[:2]] == ["/auth/v1/.well-known/jwks.json", "/auth/v1/user"]


@pytest.mark.parametrize("claims", [
    {"iss": "wrong"}, {"aud": "anon"}, {"kid": "unknown"}, {"key": ec.generate_private_key(ec.SECP256R1())},
])
def test_asymmetric_jwt_rejects_bad_claims_or_signature(api, claims):
    client, sent = api
    response = client.get("/api/users/me", headers=headers(token(asymmetric=True, **claims)))
    assert response.status_code == 401
    assert [req.url.path for req in sent] == ["/auth/v1/.well-known/jwks.json"]


@pytest.mark.parametrize("api", [{"revoked": True}], indirect=True)
def test_asymmetric_jwt_rejects_revoked_session(api):
    client, _ = api
    assert client.get("/api/users/me", headers=headers(token(asymmetric=True))).status_code == 401


@pytest.mark.parametrize("api", [{"jwks_offline": True}], indirect=True)
def test_jwks_unavailable(api):
    client, _ = api
    response = client.get("/api/users/me", headers=headers(token(asymmetric=True)))
    assert response.status_code == 503
    assert response.json() == {"detail": "auth_unavailable"}


@pytest.mark.parametrize("api", [{"offline": True}], indirect=True)
def test_auth_unavailable(api):
    client, _ = api
    response = client.get("/api/users/me", headers=headers())
    assert response.status_code == 503
    assert response.json() == {"detail": "auth_unavailable"}


def test_current_account_is_always_from_verified_token(api):
    client, sent = api
    response = client.get(f"/api/users/me?id={OTHER}", headers=headers())
    assert response.json() == {
        "id": USER, "email": "private@example.test", "username": "lucas",
        "avatar_url": None, "wallet": {"balance": 0},
    }
    assert sent[1].url.params["id"] == f"eq.{USER}"
    assert client.get(f"/api/wallet?user_id={OTHER}", headers=headers()).json() == {"balance": 0}
    assert client.get("/api/wallet").status_code == 401
    assert client.post("/api/wallet/credit", headers=headers()).status_code == 404


def test_public_profile_projection(api):
    client, _ = api
    response = client.get(f"/api/users/{OTHER}")
    assert response.status_code == 200
    assert response.json() == {"id": OTHER, "username": "lucas", "avatar_url": None}
    assert client.get("/api/users/not-a-uuid").status_code == 422


@pytest.mark.parametrize("api", [{"missing": True}], indirect=True)
def test_missing_public_profile(api):
    client, _ = api
    assert client.get(f"/api/users/{OTHER}").status_code == 404


def test_updates_only_editable_fields(api):
    client, _ = api
    response = client.patch("/api/users/me", json={"username": "  MusEe_42 ", "avatar_url": None}, headers=headers())
    assert response.status_code == 200
    assert response.json()["username"] == "musee_42"
    for payload in [
        {"id": OTHER}, {"role": "admin"}, {"balance": 500}, {"username": "àbcd"},
        {"username": "ab"}, {"avatar_url": "javascript:alert(1)"},
    ]:
        assert client.patch("/api/users/me", json=payload, headers=headers()).status_code == 422


@pytest.mark.parametrize("api", [{"conflict": True}], indirect=True)
def test_username_conflict(api):
    client, _ = api
    response = client.patch("/api/users/me", json={"username": "lucas"}, headers=headers())
    assert response.status_code == 409
    assert response.json() == {"detail": "username_taken"}


def test_pagination_keyset_and_owner_scope(api):
    client, sent = api
    first = client.get("/api/wallet/transactions", params={"limit": 1, "user_id": OTHER}, headers=headers())
    assert first.status_code == 200
    assert [item["id"] for item in first.json()["items"]] == [OTHER]
    assert sent[-1].url.params["limit"] == "2"
    assert set(first.json()["items"][0]) == {"id", "amount", "type", "reference_id", "created_at"}
    second = client.get("/api/wallet/transactions", params={
        "cursor": first.json()["next_cursor"], "limit": 1,
    }, headers=headers())
    assert [item["id"] for item in second.json()["items"]] == [USER]
    assert second.json()["next_cursor"] is None
    for params in [{"limit": 101}, {"limit": 0}, {"cursor": "broken"}, {"cursor": f"2026-01-01|{OTHER}"}]:
        assert client.get("/api/wallet/transactions", params=params, headers=headers()).status_code == 422


@pytest.mark.parametrize("amount", [0, -1, 0.5, True, "5", 2**63])
def test_service_rejects_invalid_amounts(amount):
    service = WalletService(None)
    with pytest.raises(InvalidWalletOperation):
        service.credit(UUID(USER), amount, WalletReason.GAME_REWARD, "credit")
    with pytest.raises(InvalidWalletOperation):
        service.debit(UUID(USER), amount, WalletReason.GAME_STAKE, "debit")


def test_service_validates_reasons_and_uses_privileged_rpc(api):
    service = WalletService(database.get_privileged_supabase())
    with pytest.raises(InvalidWalletOperation):
        service.credit(UUID(USER), 5, WalletReason.GAME_STAKE, "bad-reason")
    with pytest.raises(InvalidWalletOperation):
        service.debit(UUID(USER), 5, "arbitrary", "bad-reason")
    with pytest.raises(InvalidWalletOperation):
        service.credit(UUID(USER), 5, WalletReason.GAME_REWARD, "")
    assert service.credit(UUID(USER), 5, WalletReason.GAME_REWARD, "test-credit") == {"id": OTHER, "balance": 5}


def test_cors_preflight(api):
    client, _ = api
    allowed = client.options("/api/users/me", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization,content-type",
    })
    denied = client.options("/api/users/me", headers={
        "Origin": "https://unrelated.example", "Access-Control-Request-Method": "PATCH",
    })
    assert allowed.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"
    assert "Access-Control-Allow-Origin" not in denied.headers


def test_activity_routes_validate_and_use_verified_user(api):
    client, sent = api
    url = "/api/activity"
    session = {"session_id": OTHER}
    start = session | {"page": "site"}
    assert client.post(f"{url}/start", json=start).status_code == 401
    assert client.post(f"{url}/start", json=start | {"page": "profile"}, headers=headers()).status_code == 422
    assert client.post(f"{url}/start", json=start | {"user_id": OTHER}, headers=headers()).status_code == 422
    status = client.post(f"{url}/start", json=start, headers=headers()).json()
    assert status["active"] is True
    assert status["heartbeat_interval_seconds"] == 15
    assert client.post(f"{url}/heartbeat", json=session | {"sequence": True}, headers=headers()).status_code == 422
    assert client.post(f"{url}/heartbeat", json=session | {"sequence": 1}, headers=headers()).json()["heartbeat_sequence"] == 1
    assert client.post(f"{url}/stop", json=session, headers=headers()).json()["active"] is False
    assert [json.loads(req.content)["p_action"] for req in sent if "/rpc/" in req.url.path] == [
        "start", "heartbeat", "stop",
    ]


@pytest.mark.parametrize("api", [{"activity_busy": True}], indirect=True)
def test_activity_conflict_has_stable_error(api):
    client, _ = api
    response = client.post("/api/wallet/activity/start", json={"session_id": OTHER, "page": "casino"}, headers=headers())
    assert response.status_code == 409
    assert response.json() == {"detail": "activity_already_active"}
