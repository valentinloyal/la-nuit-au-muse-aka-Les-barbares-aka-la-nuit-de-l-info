from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from postgrest.exceptions import APIError

from auth import Account, current_account
from database import get_privileged_supabase
from main import app

PREFIX = "/api/casino"


@pytest.fixture
def setup():
    database = MagicMock()
    account = Account(uuid4(), None)
    app.dependency_overrides[current_account] = lambda: account
    app.dependency_overrides[get_privileged_supabase] = lambda: database
    try:
        yield TestClient(app), database, account
    finally:
        app.dependency_overrides.clear()


def round_data(game="dice", **fields):
    now = datetime.now(timezone.utc)
    return {
        "id": str(uuid4()), "game": game, "stake": 10, "status": "RUNNING",
        "result": {"number": 7}, "payout": 0, "created_at": now.isoformat(),
        "finished_at": None, "version": 0, "server_time": now.isoformat(),
        "deadline": (now + timedelta(seconds=2)).isoformat(), "private_state": {"crash": 145}, **fields,
    }


def error(code):
    return APIError({"message": code, "code": code, "details": None, "hint": None})


def test_game_catalog():
    with TestClient(app) as client:
        response = client.get(f"{PREFIX}/games")
        assert response.status_code == 200 and len(response.json()) == 9
        assert client.get(f"{PREFIX}/games/crash").json()["persistent"]
        assert client.get(f"{PREFIX}/games/poker").status_code == 422
        assert client.get(f"{PREFIX}/history").status_code == 401
        assert client.get(f"{PREFIX}/sessions/{uuid4()}").status_code == 401


def test_play_uses_verified_identity_and_filters_private_fields(setup):
    client, database, account = setup
    returned = round_data(status="COMPLETED")
    database.rpc.return_value.execute.return_value.data = returned
    payload = {"operation_id": returned["id"], "stake": 10, "options": {"side": "under", "threshold": 70}}

    result = client.post(f"{PREFIX}/games/dice/play", json=payload)
    assert result.status_code == 200
    assert "private_state" not in result.json()
    name, arguments = database.rpc.call_args.args
    assert name == "casino_create" and arguments["p_user_id"] == str(account.id)
    assert arguments["p_id"] == payload["operation_id"] and arguments["p_options"] == payload["options"]

    assert client.post(f"{PREFIX}/games/dice/start", json=payload).status_code == 400
    assert client.post(f"{PREFIX}/games/dice/play", json={**payload, "stake": True}).status_code == 422
    assert client.post(f"{PREFIX}/games/dice/play", json={**payload, "options": {}}).status_code == 422
    assert client.post(f"{PREFIX}/games/dice/play", json={**payload, "user_id": str(uuid4())}).status_code == 422

    database.rpc.return_value.execute.side_effect = error("MW004")
    assert client.post(f"{PREFIX}/games/dice/play", json=payload).json() == {"detail": "insufficient_balance"}
    database.rpc.return_value.execute.side_effect = error("unexpected")
    assert client.post(f"{PREFIX}/games/dice/play", json=payload).status_code == 503


def test_resume_and_action_replays(setup):
    client, database, account = setup
    started = round_data("blackjack", result={"player": ["8H", "9C"], "dealer": ["5H"], "player_total": 17},
                         private_state={"dealer": ["5H", "10D"], "deck": ["2H"]})
    completed = {**started, "status": "COMPLETED", "version": 1}
    calls = []

    def rpc(name, payload):
        calls.append((name, payload))
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=completed if name == "casino_update" else started))

    database.rpc.side_effect = rpc
    ledger = database.table.return_value.select.return_value.eq.return_value.eq.return_value.eq.return_value.limit.return_value
    ledger.execute.return_value.data = []
    active = client.get(f"{PREFIX}/games/blackjack/active")
    assert active.json()["result"]["dealer"] == ["5H"]
    assert "deck" not in active.text
    assert calls[-1] == ("casino_snapshot", {"p_user_id": str(account.id), "p_round_id": None, "p_game": "blackjack"})

    url = f"{PREFIX}/sessions/{started['id']}/action"
    action = {"operation_id": str(uuid4()), "action": "stand"}
    assert client.post(url, json={**action, "action": "cashout"}).status_code == 400
    response = client.post(url, json=action)
    assert response.json()["version"] == 1
    assert calls[-1][1]["p_result"]["dealer"] == ["5H", "10D", "2H"]
    assert calls[-1][1]["p_action_id"] == action["operation_id"]
    assert calls[-1][1]["p_version"] == 0

    ledger.execute.return_value.data = [{"action": "stand", "response": completed}]
    assert client.post(url, json=action).json() == response.json()
    assert client.post(url, json={**action, "action": "hit"}).status_code == 409
    ledger.execute.return_value.data = []
    started["status"] = "COMPLETED"
    assert client.post(url, json=action).json() == {"detail": "game_finished"}


def test_crash_deadline_and_owner_scope(setup):
    client, database, account = setup
    started = round_data("crash", result={"multiplier": 100})
    stopped = {**started, "status": "COMPLETED", "result": {"multiplier": 145, "cashed_out": False}}
    request = {"operation_id": started["id"], "stake": 10}

    def rpc(name, payload):
        assert payload["p_user_id"] == str(account.id)
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=stopped if name == "casino_update" else started))

    database.rpc.side_effect = rpc
    url = f"{PREFIX}/sessions/{started['id']}"
    response = client.post(f"{PREFIX}/games/crash/start", json=request)
    assert response.status_code == 200
    assert "crash" not in response.json()["result"]
    assert client.get(url).json()["result"] == {"multiplier": 100}
    started["deadline"] = started["server_time"]
    assert client.get(url).json()["result"] == stopped["result"]
    assert database.rpc.call_args.args[1]["p_expiring"]
    token = {"operation_id": str(uuid4()), "action": "cashout"}
    ledger = database.table.return_value.select.return_value.eq.return_value.eq.return_value.eq.return_value.limit.return_value
    ledger.execute.return_value.data = []
    assert client.post(url + "/action", json=token).json()["result"]["cashed_out"] is False
    database.rpc.side_effect = None
    database.rpc.return_value.execute.return_value.data = None
    assert client.get(url).status_code == 404
    assert client.post(url + "/action", json=token).status_code == 404
    assert client.get(f"{PREFIX}/games/crash/active").json() is None


def test_history_is_paged_and_owner_scoped(setup):
    client, database, account = setup
    query = database.table.return_value.select.return_value.eq.return_value
    query.order.return_value = query
    query.limit.return_value = query
    query.or_.return_value = query
    finished = round_data(status="COMPLETED")
    query.execute.return_value.data = [finished, round_data(status="COMPLETED")]
    result = client.get(f"{PREFIX}/history", params={"limit": 1}).json()
    assert len(result["items"]) == 1
    assert result["items"][0]["id"] == finished["id"]
    assert result["next_cursor"].endswith("|" + finished["id"])
    database.table.return_value.select.return_value.eq.assert_called_with("user_id", str(account.id))
    assert client.get(f"{PREFIX}/history", params={"cursor": "bad"}).status_code == 422
    query.execute.return_value.data = [finished]
    assert client.get(f"{PREFIX}/history", params={"cursor": result["next_cursor"]}).json()["next_cursor"] is None
    query.or_.assert_called_once()


def test_plinko_bills_the_batch_as_one_operation(setup):
    client, database, _account = setup
    returned = round_data("plinko", status="COMPLETED")
    database.rpc.return_value.execute.return_value.data = returned
    payload = {"operation_id": returned["id"], "stake": 30, "options": {"balls": 3}}
    url = f"{PREFIX}/games/plinko/play"

    assert client.post(url, json={**payload, "stake": 31}).json() == {"detail": "invalid_plinko_stake"}
    database.rpc.assert_not_called()
    assert client.post(url, json=payload).status_code == 200
    database.rpc.assert_called_once()
    name, arguments = database.rpc.call_args.args
    assert name == "casino_create"
    assert arguments["p_id"] == payload["operation_id"]
    assert arguments["p_stake"] == 30
    assert arguments["p_options"] == {"balls": 3}
    balls = arguments["p_result"]["balls"]
    assert len(balls) == 3
    assert arguments["p_payout"] == sum(ball["payout"] for ball in balls)
