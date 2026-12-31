-- Milestone Scheduler · release one · what became of a call, and the funnel
--
-- STATUS: applied to "milestonelaw-prod" on 2026-12-31 and checked there with
-- supabase/tests/ledger_contract.sql: 66 of 66 cases, 60-66 covering this file.
-- The app also works on a database without it: a start that cannot be counted
-- never stops a booking, and the desk hides outcome marking and shows the
-- sample funnel until these functions answer.
--
-- The desk could already show the calls ahead. It could not say what became of
-- a call once its time had passed, so nobody could tell how many booked calls
-- were actually held, or led to an engagement. This adds three things:
--
--   1. A count of visitors who started to book: one row per browser session
--      per office day, holding the day and the topic they chose.
--   2. An outcome on a booked call, marked by a signed-in member of staff
--      after the call's time: held, missed, or engaged (held, and the caller
--      then engaged the firm).
--   3. One read that adds those up by the month the booking was made in.
--
-- Rules
--   * Only the service role can call these. The app calls the desk functions
--     only for a signed-in member of staff, and passes that person's address.
--   * A start is a count, not a record of a person. The session key is stored
--     only as a one-way hash, so a row cannot be traced back to a browser, and
--     the row holds no name, number, address or time of day.
--   * A call cannot be marked before its time, and a cancelled call has no
--     outcome. Every mark, change and clearing is written to sched_audit with
--     who did it and what it replaced.
--   * The funnel read returns counts and nothing else.

-- ---------------------------------------------------------------------------
-- 1. Visitors who started to book
-- ---------------------------------------------------------------------------

create table sched_booking_starts (
  session_hash text not null,
  local_date   date not null,
  topic        text not null check (topic in ('wills-trusts', 'real-estate', 'deed-review', 'help-me-choose')),
  primary key (session_hash, local_date)
);
create index sched_booking_starts_date_idx on sched_booking_starts (local_date);

alter table sched_booking_starts enable row level security;
revoke all on sched_booking_starts from anon, authenticated;

-- Count one start. A second hold in the same session on the same office day,
-- for another time or another topic, is the same visit and changes nothing.
create or replace function sched_booking_started(p_session text, p_topic text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_session is null or length(p_session) < 8
     or p_topic is null or p_topic not in ('wills-trusts', 'real-estate', 'deed-review', 'help-me-choose') then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  insert into sched_booking_starts (session_hash, local_date, topic)
  values (encode(sha256(convert_to(p_session, 'UTF8')), 'hex'), (now() at time zone 'America/New_York')::date, p_topic)
  on conflict (session_hash, local_date) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------------
-- 2. What became of a call
-- ---------------------------------------------------------------------------

alter table sched_appointments
  add column outcome    text check (outcome in ('held', 'missed', 'engaged')),
  add column outcome_at timestamptz,
  add column outcome_by text;

-- Calls whose time has passed, newest first. No phone number and no email:
-- the desk only needs to recognise the call.
create or replace function sched_desk_past_calls(p_days integer default 30)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'ref', a.public_ref, 'starts_at', a.starts_at, 'topic', a.topic,
      'first_name', c.first_name, 'last_name', c.last_name,
      'outcome', a.outcome, 'outcome_by', a.outcome_by, 'outcome_at', a.outcome_at)
    order by a.starts_at desc), '[]'::jsonb)
  from sched_appointments a
  join sched_contacts c on c.id = a.contact_id
  where a.status = 'confirmed'
    and a.starts_at <= now()
    and a.starts_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 90)))
$$;

-- Mark a call held, missed or engaged, or clear a mark made by mistake.
create or replace function sched_desk_outcome(p_ref text, p_outcome text, p_actor text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_row sched_appointments;
  v_new text;
begin
  if p_actor is null or length(trim(p_actor)) = 0 then return jsonb_build_object('ok', false, 'reason', 'no-actor'); end if;
  if p_outcome is null or p_outcome not in ('held', 'missed', 'engaged', 'clear') then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  select * into v_row from sched_appointments where public_ref = p_ref for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'not-found'); end if;
  if v_row.status <> 'confirmed' then return jsonb_build_object('ok', false, 'reason', 'cancelled'); end if;
  if v_row.starts_at > now() then return jsonb_build_object('ok', false, 'reason', 'not-yet'); end if;

  v_new := nullif(p_outcome, 'clear');
  update sched_appointments
     set outcome    = v_new,
         outcome_at = case when v_new is null then null else now() end,
         outcome_by = case when v_new is null then null else p_actor end
   where id = v_row.id;
  insert into sched_audit (actor, action, appointment_id, prior, detail)
  values (p_actor, 'outcome-' || p_outcome, v_row.id,
          jsonb_build_object('outcome', v_row.outcome), jsonb_build_object('ref', p_ref));
  return jsonb_build_object('ok', true, 'outcome', v_new);
end $$;

-- ---------------------------------------------------------------------------
-- 3. The funnel: started, confirmed, attended, engaged
-- ---------------------------------------------------------------------------

-- By the office month a booking was made in, and the topic chosen. A booking
-- counts as confirmed in that month whenever the call itself falls, and
-- whether or not it was cancelled later. "pending" is a confirmed call with no
-- outcome yet; "unmarked" is the part of those whose time has already passed.
-- Everyone who confirmed also started, so the first step is never returned
-- smaller than the second.
create or replace function sched_desk_insights(p_months integer default 6)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  with span as (
    select (date_trunc('month', now() at time zone 'America/New_York')
            - make_interval(months => greatest(1, least(coalesce(p_months, 6), 24)) - 1))::date as earliest
  ),
  booked as (
    select to_char(a.created_at at time zone 'America/New_York', 'YYYY-MM') as month, a.topic,
           count(*) as confirmed,
           count(*) filter (where a.outcome in ('held', 'engaged')) as attended,
           count(*) filter (where a.outcome = 'engaged') as engaged,
           count(*) filter (where a.status = 'confirmed' and a.outcome is null) as pending,
           count(*) filter (where a.status = 'confirmed' and a.outcome is null and a.starts_at <= now()) as unmarked
    from sched_appointments a, span
    where (a.created_at at time zone 'America/New_York')::date >= span.earliest
    group by 1, 2
  ),
  begun as (
    select to_char(s.local_date, 'YYYY-MM') as month, s.topic, count(*) as started
    from sched_booking_starts s, span
    where s.local_date >= span.earliest
    group by 1, 2
  ),
  cells as (
    select coalesce(b.month, g.month) as month, coalesce(b.topic, g.topic) as topic,
           greatest(coalesce(g.started, 0), coalesce(b.confirmed, 0)) as started,
           coalesce(b.confirmed, 0) as confirmed, coalesce(b.attended, 0) as attended, coalesce(b.engaged, 0) as engaged,
           coalesce(b.pending, 0) as pending, coalesce(b.unmarked, 0) as unmarked
    from booked b
    full outer join begun g on g.month = b.month and g.topic = b.topic
  ),
  months as (
    select c.month,
           jsonb_object_agg(c.topic, jsonb_build_object(
             'started', c.started, 'confirmed', c.confirmed, 'attended', c.attended,
             'engaged', c.engaged, 'pending', c.pending)) as topics,
           sum(c.unmarked) as unmarked
    from cells c
    group by c.month
  )
  select jsonb_build_object(
    'now', now(),
    'months', coalesce((
      select jsonb_agg(jsonb_build_object('month', m.month, 'topics', m.topics, 'unmarked', m.unmarked) order by m.month desc)
      from months m), '[]'::jsonb))
$$;

-- Functions are callable by the service role only.
revoke all on function sched_booking_started(text, text) from public, anon, authenticated;
revoke all on function sched_desk_past_calls(integer) from public, anon, authenticated;
revoke all on function sched_desk_outcome(text, text, text) from public, anon, authenticated;
revoke all on function sched_desk_insights(integer) from public, anon, authenticated;
grant execute on function sched_booking_started(text, text) to service_role;
grant execute on function sched_desk_past_calls(integer) to service_role;
grant execute on function sched_desk_outcome(text, text, text) to service_role;
grant execute on function sched_desk_insights(integer) to service_role;
