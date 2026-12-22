-- Milestone Scheduler · release one · the staff desk: time off the calendar
--
-- STATUS: NOT YET APPLIED to "milestonelaw-prod". The database asks a person to
-- approve this file because its functions contain delete statements (to give
-- blocked time back and to reopen a date). Apply it together with the keys.
-- Until then the desk shows the day and works the callback queue, and its
-- block and closure forms answer that the action could not be done.
--
-- Rules
--   * Only the service role can call these, for a signed-in member of staff,
--     whose address is passed as the actor and written to sched_audit.
--   * Blocking time never displaces a booking: a block that would overlap a
--     booked call is refused and the references are returned, so staff phone
--     those people first. A block that overlaps a live hold is refused too.
--   * Closing a date does not cancel calls already booked on it. The answer
--     lists them, so staff can phone those people.

-- Take time off the calendar for one resource.
create or replace function sched_desk_block(p_resource text, p_from timestamptz, p_to timestamptz, p_note text, p_actor text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_refs text[];
  v_id   uuid;
begin
  if p_actor is null or length(trim(p_actor)) = 0 then return jsonb_build_object('ok', false, 'reason', 'no-actor'); end if;
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > interval '31 days' or p_to <= now() then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if not exists (select 1 from sched_resources where id = p_resource) then
    return jsonb_build_object('ok', false, 'reason', 'not-found');
  end if;

  select array_agg(a.public_ref order by a.starts_at) into v_refs
  from sched_allocations al
  join sched_appointments a on a.id = al.appointment_id
  where al.resource_id = p_resource and al.kind = 'appointment' and al.during && tstzrange(p_from, p_to, '[)');
  if v_refs is not null then
    return jsonb_build_object('ok', false, 'reason', 'has-booking', 'refs', to_jsonb(v_refs));
  end if;

  delete from sched_holds where expires_at <= now();   -- lapsed holds free their time
  begin
    insert into sched_allocations (resource_id, during, kind, note)
    values (p_resource, tstzrange(p_from, p_to, '[)'), 'block', nullif(left(trim(coalesce(p_note, '')), 200), ''))
    returning id into v_id;
  exception when exclusion_violation then
    -- A visitor is holding a time inside it right now, or it overlaps another block.
    return jsonb_build_object('ok', false, 'reason', 'held');
  end;

  insert into sched_audit (actor, action, detail)
  values (p_actor, 'blocked', jsonb_build_object('id', v_id, 'resource_id', p_resource, 'from', p_from, 'to', p_to));
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- Give blocked time back.
create or replace function sched_desk_unblock(p_id uuid, p_actor text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_row sched_allocations;
begin
  if p_actor is null or length(trim(p_actor)) = 0 then return jsonb_build_object('ok', false, 'reason', 'no-actor'); end if;
  delete from sched_allocations where id = p_id and kind = 'block' returning * into v_row;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not-found'); end if;
  insert into sched_audit (actor, action, prior, detail)
  values (p_actor, 'unblocked',
          jsonb_build_object('resource_id', v_row.resource_id, 'from', lower(v_row.during), 'to', upper(v_row.during)),
          jsonb_build_object('id', p_id));
  return jsonb_build_object('ok', true);
end $$;

-- Close a date to online booking, or open it again.
create or replace function sched_desk_closure(p_date date, p_reason text, p_actor text, p_remove boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_refs text[];
begin
  if p_actor is null or length(trim(p_actor)) = 0 then return jsonb_build_object('ok', false, 'reason', 'no-actor'); end if;
  if p_date is null or p_date < (now() at time zone 'America/New_York')::date then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;

  if p_remove then
    delete from sched_closures where local_date = p_date;
    if not found then return jsonb_build_object('ok', false, 'reason', 'not-found'); end if;
    insert into sched_audit (actor, action, detail) values (p_actor, 'closure-removed', jsonb_build_object('date', p_date));
    return jsonb_build_object('ok', true);
  end if;

  select array_agg(a.public_ref order by a.starts_at) into v_refs
  from sched_appointments a
  where a.status = 'confirmed' and (a.starts_at at time zone 'America/New_York')::date = p_date;

  insert into sched_closures (local_date, reason)
  values (p_date, nullif(left(trim(coalesce(p_reason, '')), 120), ''))
  on conflict (local_date) do update set reason = excluded.reason;
  insert into sched_audit (actor, action, detail)
  values (p_actor, 'closure-added', jsonb_build_object('date', p_date, 'booked', coalesce(to_jsonb(v_refs), '[]'::jsonb)));
  -- Calls already booked that day stay booked. They are listed so the office can phone them.
  return jsonb_build_object('ok', true, 'booked', coalesce(to_jsonb(v_refs), '[]'::jsonb));
end $$;

revoke all on function sched_desk_block(text, timestamptz, timestamptz, text, text) from public, anon, authenticated;
revoke all on function sched_desk_unblock(uuid, text) from public, anon, authenticated;
revoke all on function sched_desk_closure(date, text, text, boolean) from public, anon, authenticated;
grant execute on function sched_desk_block(text, timestamptz, timestamptz, text, text) to service_role;
grant execute on function sched_desk_unblock(uuid, text) to service_role;
grant execute on function sched_desk_closure(date, text, text, boolean) to service_role;
