-- Everything the application engine needs to compute open times, in one call:
-- the service rule, office hours, closures, the eligible resources whose
-- calendars are healthy, and every occupied interval in the window. Lapsed
-- holds are left out. Applied 2026-12-21.

create or replace function sched_availability_inputs(p_service text, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'service', (select to_jsonb(s) from sched_services s where s.id = p_service and s.active),
    'office_hours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', h.weekday,
        'open', to_char(h.open_local, 'HH24:MI'),
        'close', to_char(h.close_local, 'HH24:MI')) order by h.weekday, h.open_local)
      from sched_office_hours h), '[]'::jsonb),
    'closures', coalesce((
      select jsonb_agg(to_char(c.local_date, 'YYYY-MM-DD') order by c.local_date)
      from sched_closures c
      where c.local_date >= (p_from at time zone 'America/New_York')::date - 1), '[]'::jsonb),
    'resources', coalesce((
      select jsonb_agg(sr.resource_id order by sr.priority, sr.resource_id)
      from sched_service_resources sr
      join sched_resources r on r.id = sr.resource_id
      where sr.service_id = p_service and r.active and r.sync_state = 'ok'), '[]'::jsonb),
    'busy', coalesce((
      select jsonb_agg(jsonb_build_object(
        'resource_id', a.resource_id,
        'start', lower(a.during),
        'end', upper(a.during)))
      from sched_allocations a
      left join sched_holds h on h.id = a.hold_id
      where a.during && tstzrange(p_from, p_to, '[)')
        and (a.kind <> 'hold' or h.expires_at > now())), '[]'::jsonb)
  )
$$;

revoke all on function sched_availability_inputs(text, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function sched_availability_inputs(text, timestamptz, timestamptz) to service_role;
