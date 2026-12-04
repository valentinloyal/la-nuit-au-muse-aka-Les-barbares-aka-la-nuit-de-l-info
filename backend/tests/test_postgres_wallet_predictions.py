"""Integration tests of the weekly prediction auctions in a disposable PostgreSQL container."""

import json
import os
import subprocess
from pathlib import Path

import pytest

MIGRATIONS = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
DATABASE = "predictions_test"
ALICE = "30000000-0000-4000-8000-000000000001"
BOB = "30000000-0000-4000-8000-000000000002"
CAROL = "30000000-0000-4000-8000-000000000003"
EVENTS_SCHEMA = """
    create table public.events (
        id text primary key, title text not null, description text, year integer not null,
        category text not null, impact text, sources jsonb, additional_info jsonb,
        image_url text, rarity text not null, is_future boolean
    );
"""


@pytest.fixture(scope="module")
def sql():
    container = os.getenv("TEST_POSTGRES_CONTAINER")
    if not container:
        pytest.skip("Set TEST_POSTGRES_CONTAINER to an empty, disposable PostgreSQL container")

    def run(statement, *, error=None, database=DATABASE):
        result = subprocess.run(
            ["docker", "exec", "-i", container, "psql", "-XAt", "-U", "postgres", "-d", database,
             "-v", "ON_ERROR_STOP=1"],
            input=statement, text=True, capture_output=True, timeout=30, check=False,
        )
        if error is not None:
            assert result.returncode != 0 and error in result.stderr, result.stderr
        else:
            assert result.returncode == 0, result.stderr
        return result.stdout.strip()

    run(f"drop database if exists {DATABASE}; create database {DATABASE};", database="postgres")
    run("""
        do $$ begin
            create role anon; create role authenticated; create role service_role bypassrls;
        exception when duplicate_object then null; end $$;
        grant usage on schema public to anon, authenticated, service_role;
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable as $f$
            select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
        $f$;
    """)
    run(EVENTS_SCHEMA)
    for migration in sorted(MIGRATIONS.glob("*.sql")):
        run(f"begin;\n{migration.read_text()}\ncommit;")
    run(f"""
        insert into auth.users values ('{ALICE}'), ('{BOB}'), ('{CAROL}');
        update public.profiles set username = 'alice' where id = '{ALICE}';
        update public.wallets set balance = 1000;
    """)
    return run


def key(number):
    return f"40000000-0000-4000-8000-{number:012d}"


def propose(sql, user, theme, title, number):
    created = sql(f"select public.propose_prediction('{user}', '{theme}', '{title}', "
                  f"'Une description assez longue.', '{key(number)}')")
    return json.loads(created)


def bid(sql, user, prediction, amount, number, **options):
    return sql(f"select public.bid_prediction('{user}', '{prediction}', {amount}, '{key(number)}')", **options)


def test_first_round_is_2047_and_lists_three_themes(sql):
    board = json.loads(sql(f"select public.prediction_board('{ALICE}')"))
    assert board["round"]["year"] == 2047
    assert [theme["id"] for theme in board["themes"]] == ["Technologie", "Sciences", "Culture"]


def test_proposal_is_idempotent_and_limited_to_three_per_round(sql):
    first = propose(sql, ALICE, "Sciences", "Vaccin universel", 1)
    assert first == propose(sql, ALICE, "Sciences", "Vaccin universel", 1)
    assert first["author"] == "alice" and first["mine"] is True and first["total_bid"] == 0
    propose(sql, ALICE, "Culture", "Musée sur la Lune", 2)
    propose(sql, ALICE, "Technologie", "Ordinateur quantique domestique", 3)
    sql(f"select public.propose_prediction('{ALICE}', 'Culture', 'Encore une', 'Une description assez longue.', "
        f"'{key(4)}')", error="proposal_limit_reached")
    sql(f"select public.propose_prediction('{BOB}', 'Sport', 'Coupe du monde', 'Une description assez longue.', "
        f"'{key(5)}')", error="invalid_prediction")


def test_bids_are_debited_for_good_and_replays_are_safe(sql):
    target = propose(sql, BOB, "Sciences", "Fusion commerciale", 10)["id"]
    first = json.loads(bid(sql, ALICE, target, 150, 11))
    assert first["balance"] == 850 and first["prediction"]["total_bid"] == 150
    assert json.loads(bid(sql, ALICE, target, 150, 11))["balance"] == 850
    bid(sql, ALICE, target, 151, 11, error="idempotency_conflict")
    bid(sql, ALICE, target, 5000, 12, error="insufficient_balance")
    bid(sql, ALICE, "40000000-0000-4000-8000-999999999999", 5, 13, error="prediction_not_found")
    assert sql(f"select amount, type from public.transactions where user_id = '{ALICE}'") == "-150|event_vote"


def test_closing_the_week_keeps_two_per_theme_and_opens_the_next_year(sql):
    ids = {}
    for number, title in enumerate(["Robot jardinier", "Ville sans voiture", "Mer dépolluée"], start=20):
        ids[title] = propose(sql, CAROL, "Culture", title, number)["id"]
    bid(sql, ALICE, ids["Robot jardinier"], 30, 30)
    bid(sql, ALICE, ids["Ville sans voiture"], 20, 31)
    bid(sql, ALICE, ids["Mer dépolluée"], 10, 32)
    sql("update public.prediction_rounds set ends_at = now() - interval '1 second', "
        "starts_at = now() - interval '7 days' where year = 2047")

    board = json.loads(sql(f"select public.prediction_board('{ALICE}')"))
    assert board["round"]["year"] == 2048 and board["predictions"] == []
    winners = {(item["theme"], item["title"]) for item in board["winners"]}
    assert ("Culture", "Robot jardinier") in winners and ("Culture", "Ville sans voiture") in winners
    assert ("Culture", "Mer dépolluée") not in winners
    # Une proposition sans mise n'est jamais retenue, même seule dans son thème.
    assert ("Technologie", "Ordinateur quantique domestique") not in winners
    assert sql("select status from public.predictions where title = 'Mer dépolluée'") == "rejected"
    bid(sql, ALICE, ids["Robot jardinier"], 5, 33, error="prediction_closed")
    assert sql(f"select balance from public.wallets where user_id = '{ALICE}'") == "790"


def test_tables_are_private_to_clients(sql):
    sql("set role authenticated; select * from public.predictions;", error="permission denied")
    sql(f"set role authenticated; select public.prediction_board('{ALICE}');", error="permission denied")
