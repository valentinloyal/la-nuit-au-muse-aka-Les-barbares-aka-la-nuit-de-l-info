-- Agora du futur : chaque semaine, les visiteurs proposent des événements pour l'année suivante
-- et misent des tepicoins dessus. À la clôture, les deux propositions les plus soutenues de chaque
-- thème sont retenues, puis l'année suivante s'ouvre. Les tepicoins misés ne sont jamais rendus.

create table public.prediction_themes (
    id text primary key,
    label text not null,
    display_order integer not null unique
);

insert into public.prediction_themes (id, label, display_order) values
    ('Technologie', 'Technologie', 1),
    ('Sciences', 'Sciences', 2),
    ('Culture', 'Culture', 3)
on conflict (id) do nothing;

create table public.prediction_rounds (
    year integer primary key check (year >= 2047),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    closed_at timestamptz,
    check (ends_at > starts_at)
);

-- Première année : la semaine en cours, du lundi 00:00 UTC au lundi suivant.
insert into public.prediction_rounds (year, starts_at, ends_at)
    values (2047, date_trunc('week', now()), date_trunc('week', now()) + interval '7 days')
on conflict (year) do nothing;

create table public.predictions (
    id uuid primary key default gen_random_uuid(),
    year integer not null references public.prediction_rounds (year),
    theme text not null references public.prediction_themes (id),
    author_id uuid not null references public.profiles (id) on delete cascade,
    title text not null check (char_length(btrim(title)) between 4 and 120),
    description text not null check (char_length(btrim(description)) between 10 and 600),
    total_bid bigint not null default 0 check (total_bid >= 0),
    status text not null default 'open' check (status in ('open', 'selected', 'rejected')),
    idempotency_key uuid not null,
    created_at timestamptz not null default clock_timestamp(),
    unique (author_id, idempotency_key)
);

create index predictions_round_idx on public.predictions (year, theme, total_bid desc, created_at);

create table public.prediction_bids (
    id uuid primary key default gen_random_uuid(),
    prediction_id uuid not null references public.predictions (id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    amount bigint not null check (amount > 0),
    idempotency_key uuid not null,
    created_at timestamptz not null default clock_timestamp(),
    unique (user_id, idempotency_key)
);

create index prediction_bids_prediction_idx on public.prediction_bids (prediction_id, user_id);

alter table public.prediction_themes enable row level security;
alter table public.prediction_rounds enable row level security;
alter table public.predictions enable row level security;
alter table public.prediction_bids enable row level security;
revoke all on public.prediction_themes, public.prediction_rounds, public.predictions, public.prediction_bids
    from public, anon, authenticated, service_role;

-- Clôt chaque semaine échue, retient deux propositions par thème et ouvre l'année suivante.
-- Appelée au début de chaque lecture ou écriture : aucune tâche planifiée n'est nécessaire.
create function public.prediction_advance()
returns public.prediction_rounds
language plpgsql security definer set search_path = ''
as $$
declare
    round public.prediction_rounds%rowtype;
begin
    loop
        select * into round from public.prediction_rounds
            where closed_at is null order by year limit 1 for update;
        if not found then
            -- Ne devrait pas arriver : on rouvre une année à partir de la dernière clôturée.
            insert into public.prediction_rounds (year, starts_at, ends_at)
                select coalesce(max(year) + 1, 2047), date_trunc('week', now()),
                    date_trunc('week', now()) + interval '7 days'
                from public.prediction_rounds
            returning * into round;
        end if;
        exit when round.ends_at > now();

        update public.predictions p set status = case when ranked.position <= 2 then 'selected' else 'rejected' end
        from (
            select id, row_number() over (partition by theme order by total_bid desc, created_at, id) as position,
                total_bid
            from public.predictions where year = round.year
        ) ranked
        where p.id = ranked.id and p.status = 'open';
        -- Une proposition sans aucune mise n'est jamais retenue.
        update public.predictions set status = 'rejected' where year = round.year and total_bid = 0;

        update public.prediction_rounds set closed_at = clock_timestamp() where year = round.year;
        insert into public.prediction_rounds (year, starts_at, ends_at)
            values (round.year + 1, round.ends_at, round.ends_at + interval '7 days')
        on conflict (year) do nothing;
    end loop;
    return round;
end;
$$;

create function public.prediction_json(p public.predictions, p_user_id uuid)
returns jsonb
language sql stable set search_path = ''
as $$
    select jsonb_build_object(
        'id', p.id, 'year', p.year, 'theme', p.theme, 'title', p.title, 'description', p.description,
        'author', coalesce((select username from public.profiles where id = p.author_id), 'visiteur'),
        'mine', p.author_id = p_user_id,
        'total_bid', p.total_bid, 'status', p.status, 'created_at', p.created_at,
        'supporters', (select count(distinct user_id) from public.prediction_bids where prediction_id = p.id),
        'my_bid', coalesce((select sum(amount) from public.prediction_bids
            where prediction_id = p.id and user_id = p_user_id), 0)
    )
$$;

create function public.prediction_board(p_user_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    round public.prediction_rounds%rowtype;
begin
    round := public.prediction_advance();
    return jsonb_build_object(
        'round', jsonb_build_object('year', round.year, 'starts_at', round.starts_at, 'ends_at', round.ends_at),
        'themes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label) order by display_order), '[]')
            from public.prediction_themes),
        'predictions', (select coalesce(jsonb_agg(public.prediction_json(p, p_user_id)
                order by p.total_bid desc, p.created_at, p.id), '[]')
            from public.predictions p where p.year = round.year),
        'winners', (select coalesce(jsonb_agg(public.prediction_json(p, p_user_id)
                order by p.year desc, p.theme, p.total_bid desc), '[]')
            from public.predictions p where p.status = 'selected' and p.year >= round.year - 3)
    );
end;
$$;

create function public.propose_prediction(
    p_user_id uuid, p_theme text, p_title text, p_description text, p_idempotency_key uuid
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    round public.prediction_rounds%rowtype;
    created public.predictions%rowtype;
begin
    round := public.prediction_advance();
    select * into created from public.predictions
        where author_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
        return public.prediction_json(created, p_user_id);
    end if;
    if not exists (select 1 from public.prediction_themes where id = p_theme)
        or char_length(btrim(coalesce(p_title, ''))) not between 4 and 120
        or char_length(btrim(coalesce(p_description, ''))) not between 10 and 600
    then
        raise sqlstate 'MP004' using message = 'invalid_prediction';
    end if;
    -- Verrouille le profil pour compter les propositions sans course.
    perform 1 from public.profiles where id = p_user_id for update;
    if not found then
        raise sqlstate 'MW002' using message = 'wallet_not_found';
    end if;
    if (select count(*) from public.predictions where author_id = p_user_id and year = round.year) >= 3 then
        raise sqlstate 'MP003' using message = 'proposal_limit_reached';
    end if;
    insert into public.predictions (year, theme, author_id, title, description, idempotency_key)
        values (round.year, p_theme, p_user_id, btrim(p_title), btrim(p_description), p_idempotency_key)
        returning * into created;
    return public.prediction_json(created, p_user_id);
end;
$$;

create function public.bid_prediction(p_user_id uuid, p_prediction_id uuid, p_amount bigint, p_idempotency_key uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    round public.prediction_rounds%rowtype;
    target public.predictions%rowtype;
    existing public.prediction_bids%rowtype;
    ledger jsonb;
begin
    round := public.prediction_advance();
    select * into existing from public.prediction_bids where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
        if existing.prediction_id <> p_prediction_id or existing.amount <> p_amount then
            raise sqlstate 'MW003' using message = 'idempotency_conflict';
        end if;
        select * into target from public.predictions where id = p_prediction_id;
        return jsonb_build_object(
            'prediction', public.prediction_json(target, p_user_id),
            'balance', (select balance from public.wallets where user_id = p_user_id)
        );
    end if;
    if p_amount is null or p_amount < 1 or p_amount > 1000000 then
        raise sqlstate 'MW001' using message = 'invalid_wallet_operation';
    end if;
    select * into target from public.predictions where id = p_prediction_id for update;
    if not found then
        raise sqlstate 'MP001' using message = 'prediction_not_found';
    end if;
    if target.year <> round.year or target.status <> 'open' then
        raise sqlstate 'MP002' using message = 'prediction_closed';
    end if;
    -- Le débit est définitif : les tepicoins misés ne sont jamais rendus.
    ledger := public.apply_wallet_transaction(p_user_id, p_amount, 'debit', 'event_vote',
        'prediction-bid:' || p_idempotency_key::text, p_prediction_id);
    insert into public.prediction_bids (prediction_id, user_id, amount, idempotency_key)
        values (p_prediction_id, p_user_id, p_amount, p_idempotency_key);
    update public.predictions set total_bid = total_bid + p_amount where id = p_prediction_id
        returning * into target;
    return jsonb_build_object(
        'prediction', public.prediction_json(target, p_user_id),
        'balance', (ledger->>'balance')::bigint
    );
end;
$$;

revoke all on function public.prediction_advance(), public.prediction_json(public.predictions, uuid),
    public.prediction_board(uuid), public.propose_prediction(uuid, text, text, text, uuid),
    public.bid_prediction(uuid, uuid, bigint, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.prediction_board(uuid), public.propose_prediction(uuid, text, text, text, uuid),
    public.bid_prediction(uuid, uuid, bigint, uuid)
    to service_role;
