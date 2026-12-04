from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from auth import Account, bearer, current_account
from database import get_privileged_supabase
from main import app

USER = UUID("10000000-0000-4000-8000-000000000001")
KEY = "10000000-0000-4000-8000-000000000002"
QUOTE = "e" * 64
EVENT = {
    "id": "future", "title": "Station orbitale", "year": 2040, "category": "Sciences",
    "rarity": "rare", "image_url": None, "is_future": True, "description": None,
    "impact": None, "sources": [], "additional_info": {},
}
ITEM = {**EVENT, "unlocked_at": None, "obtained_from": None, "origin_name": None}
ARTWORK = {"id": "discovery", "name": "Discovery Case", "image_url": None, "accent_color": "#60A5FA"}
STATUS = {
    **ARTWORK, "description": "Musée", "price": 100, "is_active": True, "total": 2,
    "unlocked": 1, "remaining": 1, "effective_total": 1000, "quote": QUOTE,
}
OPENING = {
    "opening_id": KEY, "case_id": "discovery", "case": ARTWORK, "price_paid": 100,
    "balance": 450, "event": EVENT, "rarity_at_opening": "rare",
    "created_at": "2026-12-04T10:40:00Z", "collection": {"total": 2, "unlocked": 1},
}


class FakeDatabase:
    def __init__(self):
        self.calls = []
        self.data = None
        self.error = None

    def rpc(self, name, parameters):
        self.calls.append((name, parameters))
        return self

    def execute(self):
        if self.error:
            raise APIError({"code": self.error, "message": "database error"})
        return self


@pytest.fixture
def api():
    db = FakeDatabase()
    app.dependency_overrides[get_privileged_supabase] = lambda: db
    with TestClient(app) as client:
        yield client, db
    app.dependency_overrides.clear()


def authenticate():
    app.dependency_overrides[current_account] = lambda: Account(USER, None)


def status():
    return {**STATUS, "odds": [
        {"rarity": "common", "weight": 9000, "available": 0, "unlocked": 1, "total": 1},
        {"rarity": "rare", "weight": 1000, "available": 1, "unlocked": 0, "total": 1},
    ]}


def test_public_timeline_reads_every_page_without_collection_metadata(api, monkeypatch):
    client, db = api
    first_page = [{**ITEM, "id": f"event-{index}"} for index in range(100)]
    impact = "Une ville en orbite.\nUn nouveau lieu de recherche."
    pages = iter([first_page, [{**ITEM, "impact": impact}]])

    def execute():
        db.data = {"items": next(pages), "total": 101}
        return db

    monkeypatch.setattr(db, "execute", execute)
    response = client.get("/api/events")

    assert response.status_code == 200
    assert len(response.json()) == 101
    assert response.json()[0]["impact"] is None
    assert response.json()[-1] == {
        "id": "future", "title": "Station orbitale", "year": 2040, "category": "Sciences",
        "image_url": None, "is_future": True, "description": None, "impact": impact,
    }
    assert db.calls == [
        ("museum_collection", {"p_user_id": None, "p_filters": {
            "catalogue": True, "year_from": 2006, "year_to": 2046, "sort": "year_asc",
            "limit": 100, "page": page,
        }})
        for page in (1, 2)
    ]


def test_public_sources_use_only_historical_catalogue_metadata(api):
    client, db = api
    sources = [{"title": "Archives du musée", "url": "https://example.org/archives"}]
    db.data = {"items": [{**ITEM, "id": "archives", "year": 2006, "is_future": False, "sources": sources}], "total": 1}

    response = client.get("/api/events/sources")

    assert response.status_code == 200
    assert response.json() == [{"id": "archives", "title": ITEM["title"], "year": 2006, "sources": sources}]
    assert db.calls == [("museum_collection", {"p_user_id": None, "p_filters": {
        "catalogue": True, "page": 1, "limit": 100, "year_from": 2006,
        "year_to": 2026, "is_future": False, "sort": "year_asc",
    }})]


def test_public_cases_show_renormalized_probabilities(api):
    client, db = api
    db.data = [{**status(), "id": key, "price": price} for key, price in
               [("discovery", 100), ("history", 300), ("time-capsule", 750)]]
    response = client.get("/api/cases")
    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "private, no-store"
    assert db.calls == [("case_list", {"p_user_id": None})]
    assert [case["price"] for case in response.json()] == [100, 300, 750]
    assert [row["probability"] for row in response.json()[0]["odds"]] == [0, 1]

    db.data = {**status(), "effective_total": 0}
    assert [row["probability"] for row in client.get("/api/cases/discovery/odds").json()["odds"]] == [0, 0]
    db.data = [ITEM]
    assert client.get("/api/cases/discovery/contents").json() == [ITEM]
    db.data = None
    assert client.get("/api/cases/unknown").status_code == 404
    assert client.get("/api/cases/unknown/contents").status_code == 404


def test_missing_case_rpc_has_a_specific_service_error(api):
    client, db = api
    db.error = "PGRST202"
    authenticate()
    for route in ("/api/cases", "/api/cases/openings", "/api/collection"):
        response = client.get(route)
        assert response.status_code == 503
        assert response.json() == {"detail": "case_schema_unavailable"}


def test_opening_requires_authentication_and_server_quote(api):
    client, db = api
    url = "/api/cases/discovery/open"
    headers = {"If-Match": f'"{QUOTE}"'}
    assert client.post(url, json={"idempotency_key": KEY}, headers=headers).status_code == 401
    assert db.calls == []
    authenticate()
    assert client.post(url, json={"idempotency_key": KEY}).status_code == 422
    assert client.post(url, json={"idempotency_key": KEY, "price": 1}, headers=headers).status_code == 422

    db.data = OPENING
    response = client.post(url, json={"idempotency_key": KEY}, headers=headers)
    assert response.status_code == 200
    assert response.json()["balance"] == 450
    assert db.calls == [("open_museum_case", {
        "p_user_id": str(USER), "p_case_id": "discovery", "p_idempotency_key": KEY, "p_quote": QUOTE,
    })]


@pytest.mark.parametrize(("code", "status_code", "message"), [
    ("ME001", 404, "case_not_found"), ("ME002", 409, "case_inactive"),
    ("ME003", 503, "invalid_case_configuration"), ("ME004", 409, "case_complete"),
    ("ME005", 409, "case_quote_changed"), ("MW004", 409, "insufficient_balance"),
    ("MW003", 409, "idempotency_conflict"), ("40P01", 409, "transaction_conflict"),
    ("XX000", 503, "database_unavailable"),
])
def test_opening_error_codes(api, code, status_code, message):
    client, db = api
    authenticate()
    db.error = code
    response = client.post("/api/cases/discovery/open", json={"idempotency_key": KEY},
                           headers={"If-Match": f'"{QUOTE}"'})
    assert (response.status_code, response.json()) == (status_code, {"detail": message})


def test_private_reads_use_authenticated_account_and_filtered_queries(api):
    client, db = api
    for route in ["/api/cases/openings", "/api/collection", "/api/collection/stats"]:
        assert client.get(route).status_code == 401
    authenticate()
    db.data = {"items": [ITEM], "total": 34}
    response = client.get("/api/collection?year_from=2027&year_to=2046&catalogue=true&owned=false"
                          "&is_future=true&sort=rarity_desc&search=Station&category=Sciences&rarity=rare&page=2")
    assert response.status_code == 200
    assert response.json()["total"] == 34
    assert db.calls[-1] == ("museum_collection", {"p_user_id": str(USER), "p_filters": {
        "page": 2, "limit": 24, "year_from": 2027, "year_to": 2046, "is_future": True,
        "catalogue": True, "owned": False, "sort": "rarity_desc", "search": "Station",
        "category": "Sciences", "rarity": "rare",
    }})
    assert client.get("/api/collection?year_from=2046&year_to=2027").status_code == 422

    db.data = {"items": [OPENING], "total": 1, "cases": [{"id": "discovery", "name": "Discovery Case"}]}
    assert client.get("/api/cases/openings?rarity=rare&case_id=discovery&sort=oldest").status_code == 200
    assert db.calls[-1][0] == "museum_openings"
    db.data = OPENING
    assert client.get(f"/api/cases/openings/{KEY}").status_code == 200
    db.data = {"total": 2, "unlocked": 1, "historical": 0, "future": 1,
               "by_category": {"Sciences": 1}, "by_rarity": {"rare": 1}, "recent": [ITEM]}
    assert client.get("/api/collection/stats").json()["future"] == 1
    db.data = ITEM
    assert client.get("/api/collection/future").json() == ITEM
    db.data = None
    assert client.get("/api/collection/other-users-event").status_code == 404
    assert client.get(f"/api/cases/openings/{KEY}").status_code == 404


def test_verified_bearer_personalizes_public_cases(api, monkeypatch):
    client, db = api
    assert bearer.auto_error is False
    monkeypatch.setattr("cases.api.current_account", lambda _: Account(USER, None))
    db.data = status()
    assert client.get("/api/cases/discovery", headers={"Authorization": "Bearer verified"}).status_code == 200
    assert db.calls[-1][1]["p_user_id"] == str(USER)
