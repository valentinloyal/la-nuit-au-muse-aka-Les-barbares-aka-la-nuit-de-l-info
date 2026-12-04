create table if not exists public.activity_sessions (
    user_id uuid not null references public.wallets (user_id) on delete cascade,
    id uuid not null,
    ordinal bigint generated always as identity,
    page text not null check (page in ('casino', 'collection')),
    started_at timestamptz not null,
    last_heartbeat timestamptz not null,
    accumulated_seconds numeric(18,6) not null default 0 check (accumulated_seconds >= 0),
    rewarded_minutes bigint not null default 0 check (rewarded_minutes >= 0),
    heartbeat_sequence integer not null default 0 check (heartbeat_sequence >= 0),
    active boolean not null default true,
    primary key (user_id, id)
);

do $$
begin
    if not exists (
        select 1 from pg_attribute where attrelid = 'public.activity_sessions'::regclass
            and attname = 'heartbeat_sequence' and not attisdropped
    ) then
        -- A legacy stream has no acknowledged heartbeat sequence to resume.
        update public.activity_sessions set active = false where active;
        alter table public.activity_sessions
            add column ordinal bigint generated always as identity,
            add column heartbeat_sequence integer not null default 0 check (heartbeat_sequence >= 0),
            alter column accumulated_seconds type numeric(18,6),
            alter column rewarded_minutes type bigint,
            drop constraint activity_sessions_pkey,
            add primary key (user_id, id),
            drop constraint activity_sessions_user_id_fkey,
            add foreign key (user_id) references public.wallets (user_id) on delete cascade;
    end if;
end;
$$;

create index activity_sessions_user_latest_idx on public.activity_sessions (user_id, started_at desc, ordinal desc);
create unique index activity_sessions_one_active_idx on public.activity_sessions (user_id) where active;

alter table public.activity_sessions enable row level security;
revoke all on public.activity_sessions from public, anon, authenticated, service_role;
revoke all on sequence public.activity_sessions_ordinal_seq from public, anon, authenticated, service_role;

create function public.process_wallet_activity(
    p_user_id uuid,
    p_session_id uuid,
    p_action text,
    p_page text,
    p_sequence integer,
    p_max_gap_seconds integer,
    p_allowed_pages text[],
    p_reward_per_minute integer
)
returns public.activity_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
    activity public.activity_sessions%rowtype;
    previous public.activity_sessions%rowtype;
    server_time timestamptz;
    elapsed_seconds numeric;
    carried_seconds numeric := 0;
    new_minutes bigint;
begin
    if p_user_id is null or p_session_id is null
        or p_max_gap_seconds is null or p_max_gap_seconds not between 15 and 120
        or p_action is null or p_action not in ('start', 'heartbeat', 'stop')
        or (p_action = 'start' and (p_page is null or not (p_page = any(p_allowed_pages))))
        or (p_action <> 'start' and p_page is not null)
        or (p_action = 'heartbeat' and (p_sequence is null or p_sequence < 1))
        or (p_action <> 'heartbeat' and p_sequence is not null)
    then
        raise sqlstate 'MW001' using message = 'invalid_wallet_operation';
    end if;

    -- The wallet lock serializes activity transitions and all ledger writes for this account.
    perform 1 from public.wallets where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'MW002' using message = 'wallet_not_found';
    end if;
    server_time := clock_timestamp();

    select * into activity from public.activity_sessions where user_id = p_user_id and id = p_session_id;
    if p_action = 'start' then
        if found then
            if activity.page <> p_page then
                raise sqlstate 'MW003' using message = 'idempotency_conflict';
            end if;
        else
            select * into previous from public.activity_sessions
                where user_id = p_user_id order by started_at desc, ordinal desc limit 1;
            if found then
                if previous.active and
                    server_time - previous.last_heartbeat <= make_interval(secs => p_max_gap_seconds)
                then
                    raise sqlstate 'MA001' using message = 'activity_already_active';
                end if;
                if server_time - previous.started_at < interval '1 second' then
                    raise sqlstate 'MA002' using message = 'activity_rate_limited';
                end if;
                carried_seconds := previous.accumulated_seconds - previous.rewarded_minutes * 60;
                if previous.active then
                    update public.activity_sessions set active = false
                        where user_id = p_user_id and id = previous.id;
                end if;
            end if;
            insert into public.activity_sessions (user_id, id, page, started_at, last_heartbeat, accumulated_seconds)
                values (p_user_id, p_session_id, p_page, server_time, server_time, carried_seconds)
                returning * into activity;
        end if;
    elsif not found then
        raise sqlstate 'MA003' using message = 'activity_not_found';
    elsif p_action = 'stop' then
        if activity.active then
            update public.activity_sessions set active = false where user_id = p_user_id and id = p_session_id
                returning * into activity;
        end if;
    elsif not activity.active then
        raise sqlstate 'MA004' using message = 'activity_inactive';
    elsif p_sequence > activity.heartbeat_sequence then
        if p_sequence::bigint <> activity.heartbeat_sequence::bigint + 1 then
            raise sqlstate 'MA005' using message = 'activity_sequence_conflict';
        end if;
        elapsed_seconds := extract(epoch from server_time - activity.last_heartbeat);
        if elapsed_seconds < 10 then
            raise sqlstate 'MA002' using message = 'activity_rate_limited';
        end if;
        if elapsed_seconds <= p_max_gap_seconds then
            activity.accumulated_seconds := activity.accumulated_seconds + elapsed_seconds;
            new_minutes := floor(activity.accumulated_seconds / 60) - activity.rewarded_minutes;
            if new_minutes > 0 then
                perform public.apply_wallet_transaction(
                    p_user_id, new_minutes * p_reward_per_minute, 'credit', 'activity_reward',
                    'activity:' || p_session_id::text || ':' || p_sequence::text, p_session_id
                );
                activity.rewarded_minutes := activity.rewarded_minutes + new_minutes;
            end if;
        end if;
        update public.activity_sessions set
            last_heartbeat = server_time, heartbeat_sequence = p_sequence,
            accumulated_seconds = activity.accumulated_seconds, rewarded_minutes = activity.rewarded_minutes
            where user_id = p_user_id and id = p_session_id
            returning * into activity;
    end if;

    return activity;
end;
$$;

create function public.record_wallet_activity(
    p_user_id uuid,
    p_session_id uuid,
    p_action text,
    p_page text,
    p_sequence integer,
    p_max_gap_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    activity public.activity_sessions%rowtype;
begin
    activity := public.process_wallet_activity(
        p_user_id, p_session_id, p_action, p_page, p_sequence,
        p_max_gap_seconds, array['casino', 'collection'], 5
    );
    return jsonb_build_object(
        'session_id', activity.id, 'page', activity.page, 'active', activity.active,
        'last_heartbeat', activity.last_heartbeat, 'accumulated_seconds', activity.accumulated_seconds,
        'rewarded_minutes', activity.rewarded_minutes, 'heartbeat_sequence', activity.heartbeat_sequence
    );
end;
$$;

revoke all on function public.process_wallet_activity(uuid, uuid, text, text, integer, integer, text[], integer)
    from public, anon, authenticated, service_role;
revoke all on function public.record_wallet_activity(uuid, uuid, text, text, integer, integer)
    from public, anon, authenticated, service_role;
grant execute on function public.record_wallet_activity(uuid, uuid, text, text, integer, integer)
    to service_role;
