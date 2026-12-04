from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from auth import Account, current_account
from database import get_privileged_supabase
from main import app
from predictions.api import optional_user

USER = UUID("20000000-0000-4000-8000-000000000001")
KEY = "20000000-0000-4000-8000-000000000002"
PREDICTION_ID = "20000000-0000-4000-8000-000000000003"
PREDICTION = {
    "id": PREDICTION_ID, "year": 2047, "theme": "Sciences", "title": "Première greffe de cœur imprimé",
    "description": "Un cœur imprimé en 3D est greffé avec succès.", "author": "barbare", "mine": True,
    "total_bid": 120, "supporters": 3, "my_bid": 20, "status": "open", "created_at": "2026-12-04T10:00:00Z",
}
BOARD = {
    "round": {"year": 2047, "starts_at": "2026-11-30T00:00:00Z", "ends_at": "2026-12-07T00:00:00Z"},
    "themes": [{"id": "Technologie", "label": "Technologie"}, {"id": "Sciences", "label": "Sciences"}],
    "predictions": [PREDICTION],
    "winners": [],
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


def test_board_is_public_and_private_to_caches(api):
    client, db = api
    db.data = BOARD
    response = client.get("/api/predictions")
    assert response.status_code == 200
    assert response.json()["predictions"][0]["title"] == PREDICTION["title"]
    assert response.headers["cache-control"] == "private, no-store"
    assert db.calls == [("prediction_board", {"p_user_id": None})]


def test_board_reads_the_visitor_bids_when_signed_in(api):
    client, db = api
    db.data = BOARD
    app.dependency_overrides[optional_user] = lambda: USER
    response = client.get("/api/predictions")
    assert response.status_code == 200
    assert db.calls == [("prediction_board", {"p_user_id": str(USER)})]


def test_proposal_requires_an_account(api):
    client, _ = api
    response = client.post("/api/predictions", json={})
    assert response.status_code == 401


def test_proposal_is_sent_with_its_operation_key(api):
    client, db = api
    db.data = PREDICTION
    authenticate()
    body = {"theme": "Sciences", "title": PREDICTION["title"], "description": PREDICTION["description"],
            "idempotency_key": KEY}
    response = client.post("/api/predictions", json=body)
    assert response.status_code == 201
    assert db.calls == [("propose_prediction", {
        "p_user_id": str(USER), "p_theme": "Sciences", "p_title": PREDICTION["title"],
        "p_description": PREDICTION["description"], "p_idempotency_key": KEY,
    })]


@pytest.mark.parametrize("body", [
    {"theme": "Sport", "title": "Titre valide", "description": "Une description valide.", "idempotency_key": KEY},
    {"theme": "Culture", "title": "Non", "description": "Une description valide.", "idempotency_key": KEY},
    {"theme": "Culture", "title": "Titre valide", "description": "Courte", "idempotency_key": KEY},
])
def test_invalid_proposals_never_reach_the_database(api, body):
    client, db = api
    authenticate()
    assert client.post("/api/predictions", json=body).status_code == 422
    assert db.calls == []


def test_bid_debits_through_the_database(api):
    client, db = api
    db.data = {"prediction": PREDICTION, "balance": 430}
    authenticate()
    response = client.post(f"/api/predictions/{PREDICTION_ID}/bids", json={"amount": 20, "idempotency_key": KEY})
    assert response.status_code == 200
    assert response.json()["balance"] == 430
    assert db.calls == [("bid_prediction", {
        "p_user_id": str(USER), "p_prediction_id": PREDICTION_ID, "p_amount": 20, "p_idempotency_key": KEY,
    })]


@pytest.mark.parametrize("amount", [0, -5, 1_000_001])
def test_invalid_bids_are_rejected(api, amount):
    client, db = api
    authenticate()
    response = client.post(f"/api/predictions/{PREDICTION_ID}/bids", json={"amount": amount, "idempotency_key": KEY})
    assert response.status_code == 422
    assert db.calls == []


@pytest.mark.parametrize(("code", "status", "detail"), [
    ("MP001", 404, "prediction_not_found"),
    ("MP002", 409, "prediction_closed"),
    ("MP003", 409, "proposal_limit_reached"),
    ("MP004", 422, "invalid_prediction"),
    ("MW004", 409, "insufficient_balance"),
    ("PGRST202", 503, "prediction_schema_unavailable"),
])
def test_database_errors_become_api_errors(api, code, status, detail):
    client, db = api
    db.error = code
    authenticate()
    response = client.post(f"/api/predictions/{PREDICTION_ID}/bids", json={"amount": 5, "idempotency_key": KEY})
    assert (response.status_code, response.json()["detail"]) == (status, detail)
