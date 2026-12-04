create function public.museum_collection(p_user_id uuid, p_filters jsonb)
returns jsonb language sql stable security definer set search_path = ''
as $$
    with filtered as (
        select e as event, u.unlocked_at, u.obtained_from, b.name as origin_name,
            e.id, e.title, e.year, public.event_rarity_rank(e.rarity) as rarity_rank
        from public.events e
        left join public.user_events u on u.event_id = e.id and u.user_id = p_user_id
        left join public.cases b on b.id = u.obtained_from
        where (coalesce((p_filters->>'catalogue')::boolean, false) or u.event_id is not null)
        and (p_filters->>'owned' is null or (u.event_id is not null) = (p_filters->>'owned')::boolean)
        and (p_filters->>'category' is null or e.category = p_filters->>'category')
        and (p_filters->>'rarity' is null or e.rarity = p_filters->>'rarity')
        and (p_filters->>'year' is null or e.year = (p_filters->>'year')::integer)
        and e.year between coalesce((p_filters->>'year_from')::integer, e.year)
                       and coalesce((p_filters->>'year_to')::integer, e.year)
        and (p_filters->>'is_future' is null or
            (coalesce(e.is_future, false) or e.year between 2027 and 2046) = (p_filters->>'is_future')::boolean)
        and (p_filters->>'search' is null or strpos(lower(e.title), lower(p_filters->>'search')) > 0)
    ), ordered as (
        select event, unlocked_at, obtained_from, origin_name, row_number() over (
            order by
                case when p_filters->>'sort' = 'obtained_asc' then unlocked_at end asc nulls last,
                case when p_filters->>'sort' = 'obtained_desc' then unlocked_at end desc nulls last,
                case when p_filters->>'sort' = 'year_asc' then year end asc,
                case when p_filters->>'sort' = 'year_desc' then year end desc,
                case when p_filters->>'sort' = 'rarity_asc' then rarity_rank end asc,
                case when p_filters->>'sort' = 'rarity_desc' then rarity_rank end desc,
                case when p_filters->>'sort' = 'title' then lower(title) end asc, id
        ) as position from filtered
    ), page as (
        select * from ordered order by position
        offset ((p_filters->>'page')::bigint - 1) * (p_filters->>'limit')::bigint
        limit (p_filters->>'limit')::integer
    )
    select jsonb_build_object('total', (select count(*) from filtered), 'items', coalesce((
        select jsonb_agg(public.collection_event_json(event) || jsonb_build_object(
            'unlocked_at', unlocked_at, 'obtained_from', obtained_from, 'origin_name', origin_name
        ) order by position) from page
    ), '[]'::jsonb));
$$;

create function public.museum_collected_event(p_user_id uuid, p_event_id text)
returns jsonb language sql stable security definer set search_path = ''
as $$
    select public.collection_event_json(e) || jsonb_build_object(
        'unlocked_at', u.unlocked_at, 'obtained_from', u.obtained_from, 'origin_name', c.name
    )
    from public.user_events u join public.events e on e.id = u.event_id
    join public.cases c on c.id = u.obtained_from
    where u.user_id = p_user_id and u.event_id = p_event_id;
$$;

create function public.museum_collection_stats(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
    with owned as (
        select e.category, e.rarity, coalesce(e.is_future, false) or e.year between 2027 and 2046 as future
        from public.user_events u join public.events e on e.id = u.event_id
        where u.user_id = p_user_id
    )
    select jsonb_build_object(
        'total', (select count(*) from public.events), 'unlocked', count(*),
        'historical', count(*) filter (where not future), 'future', count(*) filter (where future),
        'by_category', coalesce((select jsonb_object_agg(category, n) from
            (select category, count(*) as n from owned where category is not null group by category) c), '{}'::jsonb),
        'by_rarity', coalesce((select jsonb_object_agg(rarity, n) from
            (select rarity, count(*) as n from owned where rarity is not null group by rarity) r), '{}'::jsonb),
        'recent', public.museum_collection(p_user_id, '{"sort":"obtained_desc","page":1,"limit":3}') -> 'items'
    )
    from owned;
$$;

create function public.museum_openings(p_user_id uuid, p_filters jsonb)
returns jsonb language sql stable security definer set search_path = ''
as $$
    with filtered as (
        select o from public.case_openings o
        where o.user_id = p_user_id
        and (p_filters->>'case_id' is null or o.case_id = p_filters->>'case_id')
        and (p_filters->>'rarity' is null or o.rarity_at_opening = p_filters->>'rarity')
    ), page as (
        select o, row_number() over (
            order by case when p_filters->>'sort' = 'oldest' then (o).created_at end asc,
                (o).created_at desc, (o).id desc
        ) as position from filtered
        order by position
        offset ((p_filters->>'page')::bigint - 1) * (p_filters->>'limit')::bigint
        limit (p_filters->>'limit')::integer
    ), owned_cases as (
        select distinct on (o.case_id) o.case_id, o.case_at_opening->>'name' as name
        from public.case_openings o where o.user_id = p_user_id
        order by o.case_id, o.created_at desc, o.id desc
    )
    select jsonb_build_object(
        'cases', coalesce((select jsonb_agg(jsonb_build_object('id', case_id, 'name', name)
            order by name, case_id) from owned_cases), '[]'::jsonb),
        'total', (select count(*) from filtered), 'items', coalesce((
        select jsonb_agg(public.case_opening_json(o) order by position) from page
    ), '[]'::jsonb));
$$;

create function public.museum_opening(p_user_id uuid, p_opening_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
    select public.case_opening_json(o) from public.case_openings o
    where o.user_id = p_user_id and o.id = p_opening_id;
$$;

revoke all on function public.museum_collection(uuid, jsonb), public.museum_collected_event(uuid, text),
    public.museum_collection_stats(uuid), public.museum_openings(uuid, jsonb), public.museum_opening(uuid, uuid)
    from public, anon, authenticated, service_role;
grant execute on function public.museum_collection(uuid, jsonb), public.museum_collected_event(uuid, text),
    public.museum_collection_stats(uuid), public.museum_openings(uuid, jsonb), public.museum_opening(uuid, uuid)
    to service_role;
