create table public.casino_rounds (
    user_id uuid not null references public.wallets (user_id) on delete cascade,
    id uuid not null,
    game text not null check (game in (
        'dice', 'coin-flip', 'plinko', 'crash', 'slots', 'blackjack', 'roulette', 'rock-paper-scissors', 'craps'
    )),
    stake bigint not null check (stake between 1 and 1000000),
    options jsonb not null,
    result jsonb not null,
    private_state jsonb not null,
    payout bigint not null default 0 check (payout >= 0),
    status text not null check (status in ('RUNNING', 'COMPLETED', 'EXPIRED')),
    version integer not null default 0,
    created_at timestamptz not null,
    updated_at timestamptz not null,
    deadline timestamptz,
    finished_at timestamptz,
    primary key (user_id, id),
    check (
        (status = 'RUNNING' and finished_at is null and deadline is not null and payout = 0)
        or (status <> 'RUNNING' and finished_at is not null)
    )
);

create unique index casino_rounds_running_idx on public.casino_rounds (user_id, game) where status = 'RUNNING';
create index casino_rounds_history_idx on public.casino_rounds (user_id, created_at desc, id desc);

create table public.casino_actions (
    user_id uuid not null,
    round_id uuid not null,
    id uuid not null,
    action text not null,
    response jsonb not null,
    primary key (user_id, round_id, id),
    foreign key (user_id, round_id) references public.casino_rounds (user_id, id) on delete cascade
);

alter table public.casino_rounds enable row level security;
alter table public.casino_actions enable row level security;
revoke all on public.casino_rounds, public.casino_actions from public, anon, authenticated, service_role;
grant select on public.casino_rounds, public.casino_actions to service_role;

create function public.casino_public(round_row public.casino_rounds)
returns jsonb language sql stable set search_path = '' as $$
    select jsonb_build_object(
        'id', round_row.id, 'game', round_row.game, 'stake', round_row.stake,
        'status', round_row.status, 'result', round_row.result, 'payout', round_row.payout,
        'created_at', round_row.created_at, 'finished_at', round_row.finished_at,
        'version', round_row.version
    );
$$;

-- The server reads a round together with the database clock. The deadline stays private.
create function public.casino_snapshot(p_user_id uuid, p_round_id uuid, p_game text)
returns jsonb language sql volatile set search_path = '' as $$
    select to_jsonb(round_row) || jsonb_build_object('server_time', clock_timestamp())
    from public.casino_rounds round_row
    where user_id = p_user_id and (
        (p_round_id is not null and id = p_round_id)
        or (p_round_id is null and game = p_game and status = 'RUNNING')
    );
$$;

create function public.casino_create(
    p_user_id uuid, p_id uuid, p_game text, p_stake bigint, p_options jsonb,
    p_result jsonb, p_private jsonb, p_payout bigint, p_status text, p_duration_ms integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    round_row public.casino_rounds%rowtype;
    stamp timestamptz;
begin
    perform 1 from public.wallets where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'MW002' using message = 'wallet_not_found';
    end if;

    select * into round_row from public.casino_rounds where user_id = p_user_id and id = p_id;
    if found then
        if round_row.game <> p_game or round_row.stake <> p_stake or round_row.options <> p_options then
            raise sqlstate 'MW003' using message = 'idempotency_conflict';
        end if;
        return public.casino_public(round_row);
    end if;

    stamp := clock_timestamp();
    if exists (select 1 from public.casino_rounds where user_id = p_user_id and game = p_game and status = 'RUNNING') then
        raise sqlstate 'MC001' using message = 'game_already_running';
    end if;
    if exists (
        select 1 from public.casino_rounds where user_id = p_user_id
            and created_at > stamp - interval '350 milliseconds'
    ) then
        raise sqlstate 'MC002' using message = 'game_rate_limited';
    end if;

    perform public.apply_wallet_transaction(p_user_id, p_stake, 'debit', 'game_stake', 'casino:stake:' || p_id, p_id);
    if p_payout > 0 then
        perform public.apply_wallet_transaction(p_user_id, p_payout, 'credit', 'game_reward', 'casino:payout:' || p_id, p_id);
    end if;

    insert into public.casino_rounds (
        user_id, id, game, stake, options, result, private_state, payout, status,
        created_at, updated_at, deadline, finished_at
    ) values (
        p_user_id, p_id, p_game, p_stake, p_options, p_result, p_private, p_payout, p_status,
        stamp, stamp,
        case when p_status = 'RUNNING' then stamp + p_duration_ms * interval '1 millisecond' end,
        case when p_status <> 'RUNNING' then stamp end
    ) returning * into round_row;

    return public.casino_public(round_row);
end;
$$;

create function public.casino_update(
    p_user_id uuid, p_id uuid, p_version integer, p_action_id uuid, p_action text, p_expiring boolean,
    p_result jsonb, p_private jsonb, p_payout bigint, p_status text, p_duration_ms integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
    round_row public.casino_rounds%rowtype;
    previous public.casino_actions%rowtype;
    stamp timestamptz;
    response jsonb;
    cashout_multiplier integer;
begin
    perform 1 from public.wallets where user_id = p_user_id for update;
    select * into round_row from public.casino_rounds where user_id = p_user_id and id = p_id;
    if not found then
        raise sqlstate 'MC003' using message = 'game_not_found';
    end if;

    select * into previous from public.casino_actions
        where user_id = p_user_id and round_id = p_id and id = p_action_id;
    if found then
        if previous.action <> p_action then
            raise sqlstate 'MW003' using message = 'idempotency_conflict';
        end if;
        return previous.response;
    end if;
    if round_row.version <> p_version or round_row.status <> 'RUNNING' then
        raise sqlstate 'MC005' using message = 'game_state_changed';
    end if;

    stamp := clock_timestamp();
    if (stamp >= round_row.deadline) <> p_expiring then
        raise sqlstate 'MC004' using message = 'game_deadline_changed';
    end if;
    if not p_expiring and round_row.game <> 'crash' and stamp < round_row.updated_at + interval '250 milliseconds' then
        raise sqlstate 'MC002' using message = 'game_rate_limited';
    end if;
    if not p_expiring and round_row.game = 'crash' then
        cashout_multiplier := 100 + floor(extract(epoch from stamp - round_row.created_at) * 25);
        p_result := jsonb_build_object('multiplier', cashout_multiplier, 'cashed_out', true);
        p_payout := round_row.stake * cashout_multiplier / 100;
    end if;
    if p_payout > 0 then
        perform public.apply_wallet_transaction(p_user_id, p_payout, 'credit', 'game_reward', 'casino:payout:' || p_id, p_id);
    end if;

    update public.casino_rounds
        set result = p_result, private_state = p_private, payout = p_payout, status = p_status,
            version = version + 1, updated_at = stamp,
            deadline = case when p_status = 'RUNNING' then stamp + p_duration_ms * interval '1 millisecond' end,
            finished_at = case when p_status <> 'RUNNING' then stamp end
        where user_id = p_user_id and id = p_id returning * into round_row;

    response := public.casino_public(round_row);
    if p_action_id is not null then
        insert into public.casino_actions (user_id, round_id, id, action, response)
            values (p_user_id, p_id, p_action_id, p_action, response);
    end if;
    return response;
end;
$$;

revoke all on function public.casino_public(public.casino_rounds),
    public.casino_snapshot(uuid, uuid, text),
    public.casino_create(uuid, uuid, text, bigint, jsonb, jsonb, jsonb, bigint, text, integer),
    public.casino_update(uuid, uuid, integer, uuid, text, boolean, jsonb, jsonb, bigint, text, integer)
from public, anon, authenticated, service_role;

grant execute on function public.casino_snapshot(uuid, uuid, text),
    public.casino_create(uuid, uuid, text, bigint, jsonb, jsonb, jsonb, bigint, text, integer),
    public.casino_update(uuid, uuid, integer, uuid, text, boolean, jsonb, jsonb, bigint, text, integer)
to service_role;
