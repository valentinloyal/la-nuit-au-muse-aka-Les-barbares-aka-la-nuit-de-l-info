alter table public.activity_sessions
    drop constraint activity_sessions_page_check,
    add constraint activity_sessions_page_check check (page in ('site', 'casino', 'collection'));

create or replace function public.record_wallet_activity(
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
        p_max_gap_seconds, array['site', 'casino', 'collection'], 10
    );
    return jsonb_build_object(
        'session_id', activity.id, 'page', activity.page, 'active', activity.active,
        'last_heartbeat', activity.last_heartbeat, 'accumulated_seconds', activity.accumulated_seconds,
        'rewarded_minutes', activity.rewarded_minutes,
        'seconds_to_reward', ceil(60 - (activity.accumulated_seconds - activity.rewarded_minutes * 60)),
        'heartbeat_sequence', activity.heartbeat_sequence
    );
end;
$$;
