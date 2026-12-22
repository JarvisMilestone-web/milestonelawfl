-- Milestone Scheduler · release one · the staff desk: what it reads, and the callback queue
--
-- The three functions that change the calendar (block, unblock, close a date)
-- are in 0009_staff_desk_calendar.sql.
--
-- What the office needs to run its day: one read that shows the calls ahead,
-- the callback queue and anything that went wrong, and one action that moves a
-- callback through its queue (take it, mark it done, reopen it).
--
-- Rules
--   * Only the service role can call these. The app calls them only for a
--     signed-in member of staff, and passes that person's address as the actor.
--   * The read changes nothing.
--   * A callback keeps its history: every step is written to sched_audit with
--     who did it.

-- Everything the desk shows, in one read.
create or replace function sched_desk_overview(p_days integer default 14)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'now', now(),
    'appointments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ref', a.public_ref, 'status', a.status, 'version', a.version, 'starts_at', a.starts_at,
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

-- Take a callback, mark it done, or put it back in the queue.
create or replace function sched_desk_callback(p_ref text, p_action text, p_actor text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_row sched_callbacks;
begin
  if p_actor is null or length(trim(p_actor)) = 0 then return jsonb_build_object('ok', false, 'reason', 'no-actor'); end if;
  if p_action not in ('take', 'done', 'reopen') then return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  select * into v_row from sched_callbacks where public_ref = p_ref for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not-found'); end if;

  if p_action = 'take' then
    update sched_callbacks set status = 'assigned', owner = p_actor where id = v_row.id;
  elsif p_action = 'done' then
    update sched_callbacks set status = 'done', owner = coalesce(owner, p_actor) where id = v_row.id;
  else
    update sched_callbacks set status = 'open', owner = null where id = v_row.id;
  end if;
  insert into sched_audit (actor, action, prior, detail)
  values (p_actor, 'callback-' || p_action, jsonb_build_object('status', v_row.status, 'owner', v_row.owner), jsonb_build_object('ref', p_ref));
  select * into v_row from sched_callbacks where id = v_row.id;
  return jsonb_build_object('ok', true, 'status', v_row.status, 'owner', v_row.owner);
end $$;

revoke all on function sched_desk_overview(integer) from public, anon, authenticated;
revoke all on function sched_desk_callback(text, text, text) from public, anon, authenticated;
grant execute on function sched_desk_overview(integer) to service_role;
grant execute on function sched_desk_callback(text, text, text) to service_role;
