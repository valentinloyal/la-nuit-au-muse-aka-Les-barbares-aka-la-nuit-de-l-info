"""Integration tests in an isolated, disposable PostgreSQL Docker container."""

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


@pytest.fixture(scope="module")
def postgres():
    container = os.getenv("TEST_POSTGRES_CONTAINER")
    if not container:
        pytest.skip("Set TEST_POSTGRES_CONTAINER to an empty, disposable PostgreSQL container")

    def sql(statement, *, error=None):
        result = subprocess.run(
            ["docker", "exec", "-i", container, "psql", "-XAt", "-U", "postgres", "-d", "postgres",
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
    for migration in sorted(MIGRATIONS.glob("*.sql")):
        sql(f"begin;\n{migration.read_text()}\ncommit;")
    sql(f"insert into auth.users values ('{SECOND}'), ('{BETWEEN}'), ('{RACE}');")
    return sql


def mutation(user, amount, direction, key, *, reason=None, reference="null"):
    reason = reason or ("game_reward" if direction == "credit" else "game_stake")
    return f"public.apply_wallet_transaction('{user}', {amount}, '{direction}', '{reason}', '{key}', {reference})"


def test_trigger_and_existing_accounts(postgres):
    assert postgres("""
        select count(*) from public.profiles join public.wallets on user_id = id
        where balance = 0 and username is null
    """) == "4"
    postgres("""
        begin;
        insert into auth.users values ('10000000-0000-4000-8000-000000000004');
        select count(*) from public.wallets;
        rollback;
    """)
    assert postgres("select count(*) from public.wallets") == "4"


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
