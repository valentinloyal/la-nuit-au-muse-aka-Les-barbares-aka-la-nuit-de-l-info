"""Integration tests in an isolated, disposable PostgreSQL Docker container."""

import json
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest

MIGRATIONS = Path(__file__).resolve().parents[2] / "supabase" / "migrations"
FIRST = "10000000-0000-4000-8000-000000000001"
SECOND = "10000000-0000-4000-8000-000000000002"
BETWEEN = "10000000-0000-4000-8000-000000000003"
RACE = "10000000-0000-4000-8000-000000000005"


# The deployed museum owns this table. Only test databases need a fixture.
EVENTS_SCHEMA = """
    create table public.events (
        id text primary key, title text not null, description text, year integer not null,
        category text not null, impact text, sources jsonb, additional_info jsonb,
        image_url text, rarity text not null, is_future boolean
    );
"""


@pytest.fixture(scope="module")
def postgres():
    container = os.getenv("TEST_POSTGRES_CONTAINER")
    if not container:
        pytest.skip("Set TEST_POSTGRES_CONTAINER to an empty, disposable PostgreSQL container")

    def sql(statement, *, error=None, database="postgres"):
        result = subprocess.run(
            ["docker", "exec", "-i", container, "psql", "-XAt", "-U", "postgres", "-d", database,
             "-v", "ON_ERROR_STOP=1", "-v", "VERBOSITY=verbose"],
            input=statement, text=True, capture_output=True, timeout=30, check=False,
        )
        if error is not None:
            assert result.returncode != 0 and error in result.stderr, result.stderr
        else:
            assert result.returncode == 0, result.stderr
        return result.stdout.strip()

    sql(f"""
        create role anon;
        create role authenticated;
        create role service_role bypassrls;
        grant usage on schema public to anon, authenticated, service_role;
        alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
        alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable as $$
            select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
        $$;
        grant usage on schema auth to authenticated;
        insert into auth.users values ('{FIRST}');
    """)
    sql(EVENTS_SCHEMA)
    for migration in sorted(MIGRATIONS.glob("*.sql")):
        sql(f"begin;\n{migration.read_text()}\ncommit;")
    sql(f"insert into auth.users values ('{SECOND}'), ('{BETWEEN}'), ('{RACE}');")
    return sql


def mutation(user, amount, direction, key, *, reason=None, reference="null"):
    reason = reason or ("game_reward" if direction == "credit" else "game_stake")
    return f"public.apply_wallet_transaction('{user}', {amount}, '{direction}', '{reason}', '{key}', {reference})"


def test_trigger_and_existing_accounts(postgres):
    accounts = ", ".join(f"'{user}'" for user in (FIRST, SECOND, BETWEEN, RACE))
    assert postgres(f"""
        select count(*) from public.profiles join public.wallets on user_id = id
        where balance = 0 and username is null and id in ({accounts})
    """) == "4"
    rolled_back = "10000000-0000-4000-8000-000000000004"
    assert postgres(f"""
        begin;
        insert into auth.users values ('{rolled_back}');
        select count(*) from public.wallets where user_id = '{rolled_back}';
        rollback;
        select count(*) from public.wallets where user_id = '{rolled_back}';
    """).splitlines() == ["BEGIN", "INSERT 0 1", "1", "ROLLBACK", "0"]


def test_roles_and_rls(postgres):
    postgres(f"select {mutation(FIRST, 1, 'credit', 'rls-first')};")
    postgres(f"select {mutation(SECOND, 1, 'credit', 'rls-second')};")
    own = f"set role authenticated; set request.jwt.claim.sub = '{FIRST}';"
    for table, columns, key in [
        ("profiles", "id,username,avatar_url", "id"),
        ("wallets", "user_id,balance", "user_id"),
        ("transactions", "user_id,amount,type", "user_id"),
    ]:
        assert postgres(f"{own} select {key} from public.{table};").splitlines()[-1] == FIRST
        assert postgres(f"{own} select {columns} from public.{table} where {key} = '{SECOND}';") == "SET\nSET"
        postgres(f"set role anon; select {columns} from public.{table};", error="42501")

    for role in ("anon", "authenticated", "service_role"):
        postgres(f"set role {role}; update public.wallets set balance = 500;", error="42501")
        postgres(f"set role {role}; delete from public.transactions;", error="42501")
    for role in ("authenticated", "service_role"):
        postgres(f"set role {role}; select created_at from public.profiles;", error="42501")
        postgres(f"set role {role}; select updated_at from public.wallets;", error="42501")
    for role in ("anon", "authenticated"):
        postgres(f"set role {role}; select {mutation(FIRST, 9, 'credit', 'untrusted')};", error="42501")
        postgres(f"set role {role}; update public.profiles set username = 'some_user';", error="42501")
    assert postgres("""
        select has_function_privilege('authenticated', 'public.create_museum_account()', 'execute'),
               exists (
                   select 1 from pg_proc proc
                   cross join lateral aclexplode(proc.proacl) acl
                   where proc.oid = 'public.apply_wallet_transaction(uuid,bigint,text,text,text,uuid)'::regprocedure
                     and acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
               )
    """) == "f|f"


def test_database_enforces_normalized_unique_username(postgres):
    postgres(f"set role service_role; update public.profiles set username = 'musee' where id = '{FIRST}';")
    postgres(f"set role service_role; update public.profiles set username = 'MUSEE' where id = '{SECOND}';",
             error="23514")
    postgres(f"set role service_role; update public.profiles set username = 'musee' where id = '{SECOND}';",
             error="23505")
    postgres(f"set role service_role; update public.profiles set id = '{SECOND}' where id = '{FIRST}';",
             error="42501")


def test_atomic_insufficient_and_idempotent_operations(postgres):
    def as_service(expression, error=None):
        return postgres(f"set role service_role; select {expression};", error=error).splitlines()[-1]

    credit = mutation(BETWEEN, 10, "credit", "same-credit")
    debit = mutation(BETWEEN, 4, "debit", "same-debit")
    first = as_service(credit)
    second = as_service(debit)
    assert as_service(credit) == first
    assert as_service(debit) == second
    as_service(mutation(BETWEEN, 7, "debit", "insufficient"), error="MW004")
    as_service(mutation(BETWEEN, 11, "credit", "same-credit"), error="MW003")
    as_service(mutation(BETWEEN, 10, "credit", "same-credit", reference=f"'{FIRST}'"), error="MW003")
    as_service(mutation(BETWEEN, 0, "credit", "nonpositive"), error="MW001")
    assert postgres(f"select balance from public.wallets where user_id = '{BETWEEN}';") == "6"
    assert postgres(f"select count(*) from public.transactions where user_id = '{BETWEEN}';") == "2"


def test_concurrent_operations_serialize(postgres):
    postgres(f"select {mutation(RACE, 10, 'credit', 'prepare-race')};")
    deduped = f"select {mutation(RACE, 10, 'credit', 'race-credit')};"
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(postgres, (deduped, deduped)))
    assert first == second

    def buy(key):
        try:
            postgres(f"select {mutation(RACE, 15, 'debit', key)};")
        except AssertionError as error:
            assert "MW004" in str(error)
            return "insufficient_balance"
        return "ok"

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(buy, ("race-debit-1", "race-debit-2"))) == ["insufficient_balance", "ok"]
    assert postgres(f"select balance from public.wallets where user_id = '{RACE}';") == "5"


def activity(user, session, action, *, page="null", sequence="null"):
    return f"public.record_wallet_activity('{user}', '{session}', '{action}', {page}, {sequence}, 30)"


def test_activity_rate_limits_replays_and_carries_only_validated_time(postgres):
    session = "20000000-0000-4000-8000-000000000001"
    next_session = "20000000-0000-4000-8000-000000000002"
    user = "20000000-0000-4000-8000-000000000003"
    postgres(f"insert into auth.users values ('{user}');")

    def record(action, *, id=session, page="null", sequence="null", error=None):
        data = activity(user, id, action, page=page, sequence=sequence)
        output = postgres(f"set role service_role; select {data};", error=error)
        return json.loads(output.splitlines()[-1]) if error is None else None

    def age_heartbeat(seconds, id=session):
        postgres(f"""
            update public.activity_sessions
            set last_heartbeat = clock_timestamp() - interval '{seconds} seconds',
                started_at = clock_timestamp() - interval '100 seconds'
            where user_id = '{user}' and id = '{id}';
        """)

    start = record("start", page="'site'")
    assert record("start", page="'site'") == start
    record("start", page="'collection'", error="MW003")
    record("start", id=next_session, page="'collection'", error="MA001")
    record("heartbeat", sequence=1, error="MA002")
    record("heartbeat", sequence=2, error="MA005")
    postgres(f"set role authenticated; select {activity(user, session, 'stop')};", error="42501")
    postgres("set role authenticated; select * from public.activity_sessions;", error="42501")
    postgres(f"select {activity(FIRST, session, 'stop')};", error="MA003")

    age_heartbeat(35)
    assert record("heartbeat", sequence=1)["accumulated_seconds"] == 0
    age_heartbeat(22)
    valid = record("heartbeat", sequence=2)
    assert 22 <= valid["accumulated_seconds"] < 26
    assert record("heartbeat", sequence=2) == valid
    age_heartbeat(22)
    remainder = record("heartbeat", sequence=3)["accumulated_seconds"]
    assert 44 <= remainder < 52
    stopped = record("stop")
    assert stopped["accumulated_seconds"] == remainder
    assert record("stop") == stopped
    assert record("start", page="'site'") == stopped

    switched = record("start", id=next_session, page="'collection'")
    assert switched["accumulated_seconds"] == remainder
    record("heartbeat", sequence=4, error="MA004")
    age_heartbeat(18, next_session)
    with ThreadPoolExecutor(max_workers=2) as pool:
        replays = list(pool.map(lambda _: record("heartbeat", id=next_session, sequence=1), range(2)))
    assert replays[0] == replays[1]
    assert replays[0]["rewarded_minutes"] == 1
    assert postgres(f"select balance from public.wallets where user_id = '{user}';") == "10"
    assert postgres(f"select amount, type from public.transactions where user_id = '{user}';") == "10|activity_reward"


def test_activity_single_stream_and_stale_takeover(postgres):
    user = "30000000-0000-4000-8000-000000000001"
    first = "30000000-0000-4000-8000-000000000002"
    second = "30000000-0000-4000-8000-000000000003"
    postgres(f"insert into auth.users values ('{user}');")

    def open_session(session):
        expression = activity(user, session, "start", page="'casino'")
        query = f"select {expression};"
        try:
            return json.loads(postgres(query))["session_id"]
        except AssertionError as error:
            assert "MA001" in str(error)
            return None

    with ThreadPoolExecutor(max_workers=2) as pool:
        active = [session for session in pool.map(open_session, (first, second)) if session]
    assert len(active) == 1
    winner = active[0]
    other = second if winner == first else first
    postgres(f"""
        update public.activity_sessions
        set last_heartbeat = clock_timestamp() - interval '31 seconds',
            started_at = clock_timestamp() - interval '31 seconds'
        where user_id = '{user}' and id = '{winner}';
    """)
    assert open_session(other) == other
    postgres(f"select {activity(user, winner, 'heartbeat', sequence=1)};", error="MA004")
    assert postgres(f"select id from public.activity_sessions where user_id = '{user}' and active;") == other


def casino_create(user, game, id, *, stake=10, payout=0, status="COMPLETED", duration=0, options=None, result=None):
    return (f"public.casino_create('{user}', '{id}', '{game}', {stake}, "
            f"'{json.dumps(options or {})}', '{json.dumps(result or {})}', '{{}}', {payout}, '{status}', {duration})")


def casino_update(user, id, action_id, *, version=0, expiring=False, action="cashout", payout=0):
    operation = f"'{action_id}'" if action_id else "null"
    return (f"public.casino_update('{user}', '{id}', {version}, {operation}, '{action}', {str(expiring).lower()}, "
            f"'{{}}', '{{}}', {payout}, 'COMPLETED', 0)")


def test_casino_settlement_is_atomic_and_idempotent(postgres):
    user = "40000000-0000-4000-8000-000000000001"
    round_id = "40000000-0000-4000-8000-000000000002"
    unfunded = "40000000-0000-4000-8000-000000000003"
    postgres(f"insert into auth.users values ('{user}');")
    postgres(f"select {mutation(user, 12, 'credit', 'casino-seed')};")
    batch = {"balls": [
        {"path": [0] * 8, "pocket": 0, "payout": 40},
        {"path": [1, 0] * 4, "pocket": 4, "payout": 0},
    ]}
    create = casino_create(user, "plinko", round_id, payout=40, options={"balls": 2}, result=batch)

    for role in ("anon", "authenticated"):
        postgres(f"set role {role}; select {create};", error="42501")
        postgres(f"set role {role}; select * from public.casino_rounds;", error="42501")
        postgres(f"set role {role}; select * from public.casino_actions;", error="42501")
    statement = f"set role service_role; select {create};"
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, replay = list(pool.map(postgres, (statement, statement)))
    assert first == replay
    assert "private_state" not in first
    assert json.loads(first.splitlines()[-1])["result"] == batch
    postgres(f"select {casino_create(user, 'plinko', round_id, options={'balls': 3})};", error="MW003")
    postgres(f"select {casino_create(user, 'dice', unfunded)};", error="MC002")
    postgres(f"update public.casino_rounds set created_at = clock_timestamp() - interval '1 second' where user_id = '{user}';")
    postgres(f"select {casino_create(user, 'dice', unfunded, stake=43, payout=100)};", error="MW004")
    assert postgres(f"select count(*) from public.casino_rounds where user_id = '{user}';") == "1"
    assert postgres(f"select balance from public.wallets where user_id = '{user}';") == "42"
    assert postgres(f"select count(*) from public.transactions where reference_id = '{round_id}';") == "2"


def test_casino_actions_serialize_and_cannot_cash_out_after_crash(postgres):
    user = "50000000-0000-4000-8000-000000000001"
    id = "50000000-0000-4000-8000-000000000002"
    action_id = "50000000-0000-4000-8000-000000000003"
    next_id = "50000000-0000-4000-8000-000000000004"
    postgres(f"insert into auth.users values ('{user}');")
    postgres(f"select {mutation(user, 30, 'credit', 'crash-seed')};")
    create = casino_create(user, "crash", id, status="RUNNING", duration=16000)
    postgres(f"select {create};")
    postgres(f"select {casino_create(user, 'crash', next_id, status='RUNNING', duration=16000)};", error="MC001")
    postgres(f"select {casino_update(FIRST, id, action_id)};", error="MC003")
    assert postgres(f"select public.casino_snapshot('{FIRST}', '{id}', null) is null;") == "t"

    cashout = f"select {casino_update(user, id, action_id)};"
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(postgres, (cashout, cashout)))
    assert first == second
    assert json.loads(first)["result"]["cashed_out"]
    postgres(f"select {casino_update(user, id, action_id, action='roll')};", error="MW003")
    postgres(f"select {casino_update(user, id, next_id)};", error="MC005")

    postgres(f"update public.casino_rounds set created_at = clock_timestamp() - interval '1 second' where user_id = '{user}';")
    postgres(f"select {casino_create(user, 'crash', next_id, status='RUNNING', duration=0)};")
    postgres(f"select {casino_update(user, next_id, action_id)};", error="MC004")
    postgres(f"select {casino_update(user, next_id, None, expiring=True)};")
    assert postgres(f"select count(*) from public.transactions where reference_id = '{next_id}';") == "1"


def test_migrations_upgrade_the_legacy_supabase_schema(postgres):
    name = "museum_legacy_schema"
    postgres(f"create database {name};")

    def sql(statement, **options):
        return postgres(statement, database=name, **options)

    sql(f"""
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable as $$
            select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
        $$;
        create table public.profiles (
            id uuid primary key references auth.users (id) on delete cascade,
            username text unique, avatar_url text,
            created_at timestamptz not null default now(), updated_at timestamptz not null default now()
        );
        create table public.wallets (
            user_id uuid primary key references public.profiles (id) on delete cascade,
            balance bigint not null default 0 check (balance >= 0), updated_at timestamptz not null default now()
        );
        create table public.transactions (
            id uuid primary key default gen_random_uuid(),
            user_id uuid not null references public.wallets (user_id) on delete cascade,
            amount bigint not null check (amount <> 0),
            type text not null, reference_id uuid, created_at timestamptz not null default now()
        );
        create table public.activity_sessions (
            id uuid primary key, user_id uuid not null references public.profiles (id) on delete cascade,
            page text not null check (page in ('casino','collection')),
            started_at timestamptz not null default now(), last_heartbeat timestamptz not null default now(),
            accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0),
            rewarded_minutes integer not null default 0 check (rewarded_minutes >= 0),
            active boolean not null default true
        );
        create function public.handle_new_user() returns trigger
            language plpgsql security definer set search_path = '' as $$
        BEGIN
            INSERT INTO public.profiles (id) VALUES (NEW.id);
            INSERT INTO public.wallets (user_id) VALUES (NEW.id);
            RETURN NEW;
        END;
        $$;
        create trigger on_auth_user_created after insert on auth.users
            for each row execute function public.handle_new_user();

        insert into auth.users values ('{FIRST}');
        update public.wallets set balance = 20 where user_id = '{FIRST}';
        insert into public.transactions (user_id, amount, type) values ('{FIRST}', 20, 'game_reward');
        insert into public.activity_sessions (id, user_id, page, accumulated_seconds, rewarded_minutes, started_at)
            values ('{BETWEEN}', '{FIRST}', 'collection', 75, 1, now() - interval '100 seconds');
    """)

    sql(EVENTS_SCHEMA)
    for migration in sorted(MIGRATIONS.glob("*.sql")):
        sql(f"begin;\n{migration.read_text()}\ncommit;")

    assert sql(f"select balance from public.wallets where user_id = '{FIRST}';") == "20"
    assert sql("select amount, idempotency_key is null, balance_after is null from public.transactions;") == "20|t|t"
    assert sql("select active, accumulated_seconds, rewarded_minutes from public.activity_sessions;") == "f|75.000000|1"
    assert sql("""
        select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass
            and tgname in ('on_auth_user_created','create_museum_account');
    """) == "1"
    sql(f"insert into auth.users values ('{SECOND}');")
    assert sql(f"select balance from public.wallets where user_id = '{SECOND}';") == "0"

    start = activity(FIRST, SECOND, "start", page="'site'")
    status = json.loads(sql(f"select {start};"))
    assert status["seconds_to_reward"] == 45
    played = json.loads(sql(f"select {casino_create(FIRST, 'plinko', RACE, payout=0)};"))
    assert played["status"] == "COMPLETED"
    assert sql(f"select balance from public.wallets where user_id = '{FIRST}';") == "10"


def test_museum_openings_keep_wallet_collection_and_audit_in_sync(postgres):
    user = "70000000-0000-4000-8000-000000000001"
    first_key = "70000000-0000-4000-8000-000000000002"
    other_key = "70000000-0000-4000-8000-000000000003"
    failed_key = "70000000-0000-4000-8000-000000000004"
    unused_key = "70000000-0000-4000-8000-000000000005"
    postgres(f"""
        insert into auth.users values ('{user}');
        insert into public.events (id, title, year, category, rarity, is_future) values
            ('case-common', 'Archive', 2006, 'Culture', 'common', false),
            ('case-rare', 'Archives de Mars', 2035, 'Sciences', 'rare', false);
        {MIGRATIONS.parent.joinpath("seeds", "cases.sql").read_text()}
        {MIGRATIONS.parent.joinpath("seeds", "cases.sql").read_text()}
    """)

    def state(case_id="discovery"):
        return json.loads(postgres(f"select public.case_status('{case_id}', '{user}');"))

    def open_case(key, quote, *, case_id="discovery", error=None):
        output = postgres(
            f"set role service_role; select public.open_museum_case('{user}', '{case_id}', '{key}', '{quote}');",
            error=error,
        )
        return json.loads(output.splitlines()[-1]) if error is None else None

    assert postgres("select count(*) from public.case_contents;") == "6"
    assert postgres("select array_agg(price order by display_order) from public.cases;") == "{100,300,750}"
    postgres("update public.case_rarity_weights set weight = 1 where case_id = 'discovery' and rarity = 'common';",
             error="ME003")
    initial = state()
    assert initial["effective_total"] == 7000 and initial["remaining"] == 2
    open_case(first_key, initial["quote"], error="MW004")
    open_case(failed_key, initial["quote"], case_id="missing", error="ME001")
    postgres(f"select {mutation(user, 1000, 'credit', 'opening-credit')};")

    # Override the private helper in this disposable database for deterministic draws.
    postgres("""
        create or replace function public.case_random_below(p_bound bigint)
        returns bigint language sql volatile strict set search_path = '' as $$ select 0::bigint $$;
    """)
    postgres(f"""
        update public.cases set price = 101 where id = 'discovery';
        create function public.reject_test_collection() returns trigger language plpgsql as $$
        begin raise exception 'test atomic rollback'; end; $$;
        create trigger reject_test_collection before insert on public.user_events
            for each row execute function public.reject_test_collection();
    """)
    open_case(failed_key, initial["quote"], error="ME005")
    quote = state()["quote"]
    open_case(failed_key, quote, error="test atomic rollback")
    assert postgres(f"select balance from public.wallets where user_id = '{user}';") == "1000"
    assert postgres(f"select count(*) from public.case_openings where user_id = '{user}';") == "0"
    assert postgres(f"select count(*) from public.transactions where user_id = '{user}';") == "1"
    postgres("drop trigger reject_test_collection on public.user_events; drop function public.reject_test_collection();")

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: open_case(first_key, quote), range(2)))
    first, replay = results
    assert first == replay
    assert first["event"]["id"] == "case-common" and first["balance"] == 899
    open_case(first_key, quote, case_id="history", error="MW003")
    open_case(other_key, quote, error="ME005")
    after = state()
    assert after["remaining"] == 1 and after["effective_total"] == 1000
    def compete(key):
        try:
            return open_case(key, after["quote"])
        except AssertionError as error:
            assert "ME004" in str(error)
            return None

    with ThreadPoolExecutor(max_workers=2) as pool:
        competing = list(pool.map(compete, (other_key, failed_key)))
    assert competing.count(None) == 1
    second = next(result for result in competing if result is not None)
    assert second["event"]["is_future"] is True and second["event"]["id"] == "case-rare"
    assert second["balance"] == 798
    open_case(unused_key, state()["quote"], error="ME004")
    postgres("update public.cases set is_active = false where id = 'history';")
    open_case(unused_key, quote, case_id="history", error="ME002")
    assert postgres(f"""
        select amount, type, reference_id from public.transactions
        where user_id = '{user}' and reference_id = '{first["opening_id"]}';
    """) == f'-101|collection_purchase|{first["opening_id"]}'

    result = json.loads(postgres(f"select public.museum_collection_stats('{user}');"))
    assert (result["total"], result["unlocked"], result["historical"], result["future"]) == (2, 2, 1, 1)
    assert result["by_category"] == {"Culture": 1, "Sciences": 1}
    assert result["by_rarity"] == {"common": 1, "rare": 1}
    assert len(result["recent"]) == 2
    assert json.loads(postgres(f"""
        select public.museum_collection('{user}',
            '{{"search":"mars","year_from":2027,"is_future":true,"sort":"year_desc","page":1,"limit":1}}');
    """))["items"][0]["id"] == "case-rare"
    history = json.loads(postgres(f"""
        select public.museum_openings('{user}', '{{"sort":"oldest","page":1,"limit":1}}');
    """))
    assert history["items"][0]["opening_id"] == first["opening_id"]
    assert history["total"] == 2 and history["cases"] == [{"id": "discovery", "name": "Discovery Case"}]
    assert postgres(f"select public.museum_opening('{FIRST}', '{first['opening_id']}');") == ""
    assert postgres(f"select public.museum_collected_event('{FIRST}', 'case-rare');") == ""
    for table in ("user_events", "case_openings"):
        assert postgres(f"""
            set role authenticated; set request.jwt.claim.sub = '{FIRST}';
            select count(*) from public.{table};
        """).splitlines()[-1] == "0"
    postgres(f"""
        set role authenticated;
        select public.open_museum_case('{user}', 'discovery', '{first_key}', '{quote}');
    """, error="42501")
