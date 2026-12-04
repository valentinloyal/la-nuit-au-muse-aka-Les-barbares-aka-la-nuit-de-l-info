create table if not exists public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    username text unique,
    avatar_url text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.wallets (
    user_id uuid primary key references public.profiles (id) on delete cascade,
    balance bigint not null default 0 check (balance >= 0),
    updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.wallets (user_id) on delete cascade,
    amount bigint not null check (amount <> 0),
    type text not null,
    reference_id uuid,
    idempotency_key text not null,
    balance_after bigint not null,
    created_at timestamptz not null default clock_timestamp()
);

-- Older deployments already have these tables. Existing ledger entries have no
-- recorded balance snapshot or operation key. Require both on future writes.
alter table public.transactions
    add column if not exists idempotency_key text,
    add column if not exists balance_after bigint,
    add constraint transactions_ledger_metadata_check check (
        idempotency_key is not null and length(idempotency_key) between 1 and 128
        and balance_after is not null and balance_after >= 0
    ) not valid,
    add constraint transactions_reason_check check (
        (amount > 0 and type in ('activity_reward', 'game_reward'))
        or (amount < 0 and type in ('game_stake', 'collection_purchase', 'event_vote'))
    ) not valid;

alter table public.profiles add constraint profiles_username_format_check
    check (username collate "C" ~ '^[a-z0-9_-]{3,24}$') not valid;

create unique index if not exists transactions_user_id_idempotency_key_key
    on public.transactions (user_id, idempotency_key);

create index if not exists transactions_user_history_idx
    on public.transactions (user_id, created_at desc, id desc);

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.transactions enable row level security;

revoke all on public.profiles, public.wallets, public.transactions
    from public, anon, authenticated, service_role;
grant select (id, username, avatar_url) on public.profiles to authenticated, service_role;
grant select (user_id, balance) on public.wallets to authenticated, service_role;
grant select (id, user_id, amount, type, reference_id, created_at)
    on public.transactions to authenticated, service_role;
grant update (username, avatar_url, updated_at) on public.profiles to service_role;

create policy profiles_read_own on public.profiles
    for select to authenticated using ((select auth.uid()) = id);
create policy wallets_read_own on public.wallets
    for select to authenticated using ((select auth.uid()) = user_id);
create policy transactions_read_own on public.transactions
    for select to authenticated using ((select auth.uid()) = user_id);

create function public.create_museum_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
    insert into public.wallets (user_id) values (new.id) on conflict (user_id) do nothing;
    return new;
end;
$$;

revoke all on function public.create_museum_account()
    from public, anon, authenticated, service_role;

do $$
begin
    -- Replace the legacy account trigger only when it invokes the old installer.
    if exists (
        select 1 from pg_trigger
        where tgrelid = 'auth.users'::regclass and tgname = 'on_auth_user_created'
            and tgfoid = to_regprocedure('public.handle_new_user()')
            and regexp_replace((select prosrc from pg_proc where oid = tgfoid), '[[:space:]]+', '', 'g')
                = 'BEGININSERTINTOpublic.profiles(id)VALUES(NEW.id);INSERTINTOpublic.wallets(user_id)VALUES(NEW.id);RETURNNEW;END;'
    ) then
        drop trigger on_auth_user_created on auth.users;
    end if;
end;
$$;

create trigger create_museum_account
    after insert on auth.users
    for each row execute function public.create_museum_account();

insert into public.profiles (id)
    select id from auth.users on conflict (id) do nothing;
insert into public.wallets (user_id)
    select id from public.profiles on conflict (user_id) do nothing;

create function public.apply_wallet_transaction(
    p_user_id uuid,
    p_amount bigint,
    p_direction text,
    p_type text,
    p_idempotency_key text,
    p_reference_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_balance bigint;
    signed_amount bigint;
    entry public.transactions%rowtype;
begin
    if p_user_id is null or p_amount is null or p_amount <= 0
        or p_idempotency_key is null or length(p_idempotency_key) not between 1 and 128
        or p_type is null or p_direction is null
        or not (
            (p_direction = 'credit' and p_type in ('activity_reward', 'game_reward'))
            or (p_direction = 'debit' and p_type in ('game_stake', 'collection_purchase', 'event_vote'))
        )
    then
        raise sqlstate 'MW001' using message = 'invalid_wallet_operation';
    end if;

    -- Serialize all mutations for this wallet, including replays.
    select balance into current_balance
        from public.wallets where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'MW002' using message = 'wallet_not_found';
    end if;

    signed_amount := case when p_direction = 'debit' then -p_amount else p_amount end;
    select * into entry from public.transactions
        where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
        if entry.amount <> signed_amount or entry.type <> p_type
            or entry.reference_id is distinct from p_reference_id
        then
            raise sqlstate 'MW003' using message = 'idempotency_conflict';
        end if;
    else
        if current_balance < -signed_amount then
            raise sqlstate 'MW004' using message = 'insufficient_balance';
        end if;
        if signed_amount > 9223372036854775807 - current_balance then
            raise sqlstate 'MW005' using message = 'balance_limit_exceeded';
        end if;

        update public.wallets
            set balance = current_balance + signed_amount, updated_at = clock_timestamp()
            where user_id = p_user_id;

        insert into public.transactions (user_id, amount, type, reference_id, idempotency_key, balance_after)
            values (p_user_id, signed_amount, p_type, p_reference_id, p_idempotency_key,
                current_balance + signed_amount)
            returning * into entry;
    end if;
    return jsonb_build_object('id', entry.id, 'balance', entry.balance_after);
end;
$$;

revoke all on function public.apply_wallet_transaction(uuid, bigint, text, text, text, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.apply_wallet_transaction(uuid, bigint, text, text, text, uuid)
    to service_role;
