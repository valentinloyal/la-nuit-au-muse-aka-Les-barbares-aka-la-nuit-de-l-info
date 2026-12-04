create table public.cases (
    id text primary key,
    name text not null,
    description text not null,
    price bigint not null check (price > 0),
    image_url text,
    accent_color text not null check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
    is_active boolean not null default true,
    display_order integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create function public.event_rarity_rank(p_rarity text)
returns integer language sql immutable strict set search_path = ''
as $$
    select array_position(array['common','uncommon','rare','epic','legendary','mythic'], p_rarity);
$$;

create table public.case_rarity_weights (
    case_id text not null references public.cases on delete cascade,
    rarity text not null check (public.event_rarity_rank(rarity) is not null),
    weight integer not null check (weight between 0 and 10000),
    primary key (case_id, rarity)
);

create table public.case_contents (
    case_id text not null references public.cases on delete cascade,
    event_id text not null references public.events (id),
    is_active boolean not null default true,
    primary key (case_id, event_id)
);
create index case_contents_event_idx on public.case_contents (event_id);

create table public.case_openings (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles (id) on delete cascade,
    case_id text not null references public.cases,
    event_id text not null references public.events (id),
    price_paid bigint not null check (price_paid > 0),
    rarity_at_opening text not null check (public.event_rarity_rank(rarity_at_opening) is not null),
    balance_after bigint not null check (balance_after >= 0),
    idempotency_key uuid not null,
    created_at timestamptz not null default clock_timestamp(),
    case_at_opening jsonb not null,
    event_at_opening jsonb not null,
    collection_at_opening jsonb not null,
    unique (user_id, idempotency_key),
    unique (user_id, event_id),
    unique (user_id, event_id, case_id, id)
);
create index case_openings_history_idx on public.case_openings (user_id, created_at desc, id desc);
create index case_openings_case_idx on public.case_openings (case_id);
create index case_openings_event_idx on public.case_openings (event_id);

create table public.user_events (
    user_id uuid not null references public.profiles (id) on delete cascade,
    event_id text not null references public.events (id),
    unlocked_at timestamptz not null,
    obtained_from text not null references public.cases (id),
    opening_id uuid not null,
    primary key (user_id, event_id),
    foreign key (user_id, event_id, obtained_from, opening_id)
        references public.case_openings (user_id, event_id, case_id, id) on delete cascade
);
create index user_events_event_idx on public.user_events (event_id);
create index user_events_case_idx on public.user_events (obtained_from);

alter table public.cases enable row level security;
alter table public.case_rarity_weights enable row level security;
alter table public.case_contents enable row level security;
alter table public.case_openings enable row level security;
alter table public.user_events enable row level security;

revoke all on public.cases, public.case_rarity_weights, public.case_contents, public.case_openings, public.user_events
    from public, anon, authenticated, service_role;
grant select on public.cases, public.case_rarity_weights, public.case_contents to anon, authenticated, service_role;
grant select on public.case_openings, public.user_events to authenticated, service_role;
grant insert, update, delete on public.cases, public.case_rarity_weights, public.case_contents to service_role;
create policy cases_read_active on public.cases for select to anon, authenticated using (is_active);
create policy weights_read_active on public.case_rarity_weights for select to anon, authenticated
    using (exists (select 1 from public.cases where id = case_id and is_active));
create policy contents_read_active on public.case_contents for select to anon, authenticated
    using (is_active and exists (select 1 from public.cases where id = case_id and is_active));
create policy openings_read_own on public.case_openings for select to authenticated
    using ((select auth.uid()) = user_id);
create policy collection_read_own on public.user_events for select to authenticated
    using ((select auth.uid()) = user_id);

create function public.validate_case_weights()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
    case_ids text[];
    checked_id text;
begin
    if tg_table_name = 'cases' then
        case_ids := array[new.id];
    elsif tg_op = 'UPDATE' then
        case_ids := array[old.case_id, new.case_id];
    elsif tg_op = 'DELETE' then
        case_ids := array[old.case_id];
    else
        case_ids := array[new.case_id];
    end if;
    foreach checked_id in array case_ids loop
        -- Serialize validation of concurrent edits of different weight rows.
        perform id from public.cases where id = checked_id and is_active for no key update;
        if found and (select coalesce(sum(weight), 0) from public.case_rarity_weights where case_id = checked_id) <> 10000 then
            raise sqlstate 'ME003' using message = 'invalid_case_configuration';
        end if;
    end loop;
    return null;
end;
$$;
create constraint trigger cases_validate_weights after insert or update on public.cases
    deferrable initially deferred for each row execute function public.validate_case_weights();
create constraint trigger weights_validate_total after insert or update or delete on public.case_rarity_weights
    deferrable initially deferred for each row execute function public.validate_case_weights();

create function public.collection_event_json(e public.events)
returns jsonb language sql stable set search_path = ''
as $$
    select jsonb_build_object(
        'id', e.id, 'title', e.title, 'description', e.description,
        'year', e.year, 'category', e.category, 'impact', e.impact, 'sources', e.sources,
        'additional_info', e.additional_info, 'image_url', e.image_url, 'rarity', e.rarity,
        'is_future', coalesce(e.is_future, false) or e.year between 2027 and 2046
    );
$$;

create function public.case_status(p_case_id text, p_user_id uuid)
returns jsonb language sql stable set search_path = ''
as $$
    with candidates as (
        select e.id, e.rarity, u.event_id is not null as owned
        from public.case_contents c
        join public.events e on e.id = c.event_id
        left join public.user_events u on u.event_id = e.id and u.user_id = p_user_id
        where c.case_id = p_case_id and c.is_active
    ), odds as (
        select r.rarity, coalesce(w.weight, 0) as weight,
            count(c.id) filter (where not c.owned) as available,
            count(c.id) filter (where c.owned) as unlocked,
            count(c.id) as total
        from unnest(array['common','uncommon','rare','epic','legendary','mythic']) r(rarity)
        left join public.case_rarity_weights w on w.case_id = p_case_id and w.rarity = r.rarity
        left join candidates c on c.rarity = r.rarity
        group by r.rarity, w.weight
    )
    select to_jsonb(b) || stats.summary || jsonb_build_object(
        'quote', encode(sha256(convert_to(jsonb_build_array(
            p_user_id, b.id, b.price, b.is_active, stats.odds,
            (select jsonb_agg(to_jsonb(c) order by c.id) from candidates c)
        )::text, 'UTF8')), 'hex')
    )
    from public.cases b
    cross join lateral (
        select jsonb_build_object('total', sum(total), 'unlocked', sum(unlocked),
            'remaining', coalesce(sum(available) filter (where weight > 0), 0),
            'effective_total', coalesce(sum(weight) filter (where available > 0), 0),
            'configured_total', sum(weight),
            'odds', jsonb_agg(to_jsonb(odds) order by public.event_rarity_rank(rarity))) as summary,
            jsonb_agg(to_jsonb(odds) order by public.event_rarity_rank(rarity)) as odds
        from odds
    ) stats
    where b.id = p_case_id;
$$;

create function public.case_list(p_user_id uuid)
returns jsonb language sql stable set search_path = ''
as $$
    select coalesce(jsonb_agg(public.case_status(c.id, p_user_id) order by c.display_order, c.id), '[]'::jsonb)
    from public.cases c where c.is_active;
$$;

create function public.case_inventory(p_case_id text, p_user_id uuid)
returns jsonb language sql stable set search_path = ''
as $$
    select case when b.is_active then coalesce((
        select jsonb_agg(public.collection_event_json(e) || jsonb_build_object(
            'unlocked_at', u.unlocked_at, 'obtained_from', u.obtained_from, 'origin_name', origin.name
        ) order by e.year, e.title, e.id)
        from public.case_contents c join public.events e on e.id = c.event_id
        left join public.user_events u on u.event_id = e.id and u.user_id = p_user_id
        left join public.cases origin on origin.id = u.obtained_from
        where c.case_id = b.id and c.is_active
    ), '[]'::jsonb) end
    from public.cases b where b.id = p_case_id;
$$;

-- The first four UUID bytes are cryptographically random. Rejection sampling
-- avoids modulo bias, including for weights that do not divide 2^32.
create function public.case_random_below(p_bound bigint)
returns bigint language plpgsql volatile strict set search_path = ''
as $$
declare
    sample bytea;
    n bigint;
begin
    if p_bound < 1 or p_bound > 4294967296 then
        raise sqlstate 'ME003' using message = 'invalid_case_configuration';
    end if;
    loop
        sample := uuid_send(gen_random_uuid());
        n := get_byte(sample, 0)::bigint * 16777216 + get_byte(sample, 1) * 65536
            + get_byte(sample, 2) * 256 + get_byte(sample, 3);
        if n < 4294967296 - (4294967296 % p_bound) then
            return n % p_bound;
        end if;
    end loop;
end;
$$;

create function public.case_opening_json(o public.case_openings)
returns jsonb language sql stable set search_path = ''
as $$
    select jsonb_build_object(
        'opening_id', o.id, 'case_id', o.case_id, 'case', o.case_at_opening,
        'event', o.event_at_opening, 'price_paid', o.price_paid, 'balance', o.balance_after,
        'rarity_at_opening', o.rarity_at_opening, 'created_at', o.created_at, 'collection', o.collection_at_opening
    );
$$;

create function public.open_museum_case(p_user_id uuid, p_case_id text, p_idempotency_key uuid, p_quote text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    wallet_balance bigint;
    status jsonb;
    opening public.case_openings%rowtype;
    selected_event public.events%rowtype;
    selected_rarity text;
    draw bigint;
    member_offset bigint;
    price bigint;
    ledger jsonb;
begin
    -- Freeze the catalogue while validating the quote and drawing. Share locks
    -- allow parallel openings by different users and block only catalogue writes.
    lock table public.cases, public.case_rarity_weights, public.case_contents, public.events in share mode;
    select balance into wallet_balance from public.wallets where user_id = p_user_id for update;
    if not found then
        raise sqlstate 'MW002' using message = 'wallet_not_found';
    end if;
    select * into opening from public.case_openings where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
        if opening.case_id <> p_case_id then
            raise sqlstate 'MW003' using message = 'idempotency_conflict';
        end if;
        return public.case_opening_json(opening);
    end if;
    status := public.case_status(p_case_id, p_user_id);
    if status is null then
        raise sqlstate 'ME001' using message = 'case_not_found';
    end if;
    if not (status->>'is_active')::boolean then
        raise sqlstate 'ME002' using message = 'case_inactive';
    end if;
    if (status->>'configured_total')::integer <> 10000 then
        raise sqlstate 'ME003' using message = 'invalid_case_configuration';
    end if;
    if coalesce((status->>'effective_total')::bigint, 0) = 0 then
        raise sqlstate 'ME004' using message = 'case_complete';
    end if;
    if status->>'quote' is distinct from p_quote then
        raise sqlstate 'ME005' using message = 'case_quote_changed';
    end if;
    price := (status->>'price')::bigint;
    if wallet_balance < price then
        raise sqlstate 'MW004' using message = 'insufficient_balance';
    end if;

    draw := public.case_random_below((status->>'effective_total')::bigint);
    select options.rarity, public.case_random_below(options.available)
        into selected_rarity, member_offset
    from (
        select r.rarity, r.available,
            sum(r.weight) over (order by public.event_rarity_rank(r.rarity)) as upper_bound
        from jsonb_to_recordset(status->'odds') r(rarity text, available bigint, weight integer)
        where r.available > 0 and r.weight > 0
    ) options where options.upper_bound > draw order by options.upper_bound limit 1;

    select e.* into strict selected_event
    from public.case_contents c join public.events e on e.id = c.event_id
    where c.case_id = p_case_id and c.is_active and e.rarity = selected_rarity
        and not exists (select 1 from public.user_events u where u.user_id = p_user_id and u.event_id = e.id)
    order by e.id offset member_offset limit 1;

    opening.id := gen_random_uuid();
    ledger := public.apply_wallet_transaction(p_user_id, price, 'debit', 'collection_purchase',
        'case-opening:' || p_idempotency_key::text, opening.id);

    insert into public.case_openings (
        id, user_id, case_id, event_id, price_paid, rarity_at_opening, balance_after, idempotency_key,
        case_at_opening, event_at_opening, collection_at_opening
    ) values (
        opening.id, p_user_id, p_case_id, selected_event.id, price, selected_rarity,
        (ledger->>'balance')::bigint, p_idempotency_key,
        jsonb_build_object('id', p_case_id, 'name', status->>'name', 'image_url', status->'image_url', 'accent_color', status->>'accent_color'),
        public.collection_event_json(selected_event),
        jsonb_build_object('total', (select count(*) from public.events),
            'unlocked', 1 + (select count(*) from public.user_events where user_id = p_user_id))
    ) returning * into opening;

    insert into public.user_events (user_id, event_id, unlocked_at, obtained_from, opening_id)
    values (p_user_id, selected_event.id, opening.created_at, p_case_id, opening.id);
    return public.case_opening_json(opening);
end;
$$;

revoke all on function public.validate_case_weights(), public.case_random_below(bigint),
    public.collection_event_json(public.events), public.case_opening_json(public.case_openings)
    from public, anon, authenticated, service_role;
revoke all on function public.case_status(text, uuid), public.case_list(uuid),
    public.case_inventory(text, uuid), public.open_museum_case(uuid, text, uuid, text)
    from public, anon, authenticated, service_role;
grant execute on function public.case_status(text, uuid), public.case_list(uuid),
    public.case_inventory(text, uuid), public.open_museum_case(uuid, text, uuid, text)
    to service_role;
-- Read RPCs use definer rights to share the private field projection helper.
alter function public.case_status(text, uuid) security definer;
alter function public.case_list(uuid) security definer;
alter function public.case_inventory(text, uuid) security definer;
-- Shared by the initial migration and the optional catalogue backfill.
create function public.seed_museum_cases()
returns void language sql set search_path = ''
as $$
    insert into public.cases (id, name, description, price, accent_color, display_order) values
        ('discovery', 'Discovery Case', 'Ouvrez une caisse d’expédition pour retrouver les archives du musée.', 100, '#60A5FA', 1),
        ('history', 'History Case', 'Explorez les pièces conservées dans le coffre des grandes époques.', 300, '#C084FC', 2),
        ('time-capsule', 'Time Capsule', 'Traversez les époques et découvrez des scénarios pour le monde de demain.', 750, '#FBBF24', 3)
    on conflict (id) do nothing;

    with seed (case_id, weights) as (values
        ('discovery', array[6000, 2500, 1000, 400, 90, 10]),
        ('history', array[2500, 3500, 2500, 1000, 400, 100]),
        ('time-capsule', array[500, 1000, 3000, 3500, 1500, 500])
    )
    insert into public.case_rarity_weights (case_id, rarity, weight)
    select case_id, r.rarity, weights[r.position]
    from seed cross join unnest(array['common','uncommon','rare','epic','legendary','mythic'])
        with ordinality r(rarity, position)
    where not exists (select 1 from public.case_rarity_weights w where w.case_id = seed.case_id)
    on conflict do nothing;

    insert into public.case_contents (case_id, event_id)
    select c.id, e.id from public.cases c cross join public.events e
    where c.id in ('discovery', 'history', 'time-capsule')
    on conflict do nothing;
$$;
revoke all on function public.seed_museum_cases() from public, anon, authenticated, service_role;
select public.seed_museum_cases();
