-- Milestone Scheduler · release one · the staff desk: which line a call is on
--
-- The desk's read now says which line each booked call is on, so the desk can
-- draw a day for one line: what is booked, what is blocked and what is open.
-- A cancelled call holds no time, so its line is null.
--
-- Only the read changes. It still changes nothing in the calendar, and only
-- the service role can call it (the grants from 0008 stay as they are).

create or replace function sched_desk_overview(p_days integer default 14)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'now', now(),
    'appointments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ref', a.public_ref, 'status', a.status, 'version', a.version, 'starts_at', a.starts_at,
        'resource_id', (select al.resource_id from sched_allocations al where al.appointment_id = a.id limit 1),
        'topic', a.topic, 'first_name', c.first_name, 'last_name', c.last_name,
        'phone', c.phone, 'email', c.email, 'language', c.language,
        'created_at', a.created_at, 'updated_at', a.updated_at) order by a.starts_at)
      from sched_appointments a
      join sched_contacts c on c.id = a.contact_id
      where (a.status = 'confirmed'
             and a.starts_at >= date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York'
             and a.starts_at < now() + make_interval(days => greatest(1, least(coalesce(p_days, 14), 60))))
         or (a.status = 'cancelled' and a.updated_at >= now() - interval '2 days')), '[]'::jsonb),
    'callbacks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ref', k.public_ref, 'first_name', k.first_name, 'phone', k.phone, 'language', k.language,
        'topic', k.topic, 'status', k.status, 'owner', k.owner, 'created_at', k.created_at) order by k.created_at)
      from sched_callbacks k
      where k.status <> 'done' or k.created_at >= now() - interval '2 days'), '[]'::jsonb),
    'failed_notices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ref', a.public_ref, 'kind', j.kind, 'first_name', c.first_name, 'phone', c.phone, 'starts_at', a.starts_at)
        order by a.starts_at)
      from sched_jobs j
      join sched_appointments a on a.id = j.appointment_id
      join sched_contacts c on c.id = a.contact_id
      where j.status = 'failed' and j.created_at >= now() - interval '14 days'), '[]'::jsonb),
    'office_failed', (select count(*) from sched_office_notices n where n.status = 'failed' and n.created_at >= now() - interval '14 days'),
    'resources', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.display_name, 'active', r.active, 'sync_state', r.sync_state) order by r.id)
      from sched_resources r), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', al.id, 'resource_id', al.resource_id, 'from', lower(al.during), 'to', upper(al.during), 'note', al.note)
        order by lower(al.during))
      from sched_allocations al
      where al.kind = 'block' and upper(al.during) > now()), '[]'::jsonb),
    'closures', coalesce((
      select jsonb_agg(jsonb_build_object('date', to_char(cl.local_date, 'YYYY-MM-DD'), 'reason', cl.reason) order by cl.local_date)
      from sched_closures cl
      where cl.local_date >= (now() at time zone 'America/New_York')::date), '[]'::jsonb)
  )
$$;
