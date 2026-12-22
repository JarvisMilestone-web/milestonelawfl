-- Milestone Scheduler · release one · reservation ledger
--
-- STATUS: applied to the law firm's Supabase project "milestonelaw-prod" on
-- 2026-12-21 and checked there with supabase/tests/ledger_contract.sql
-- (25 of 25 cases pass). The reference behaviour is src/lib/scheduler/ledger.ts
-- (MemoryLedger) and its test suite. The database holds no real bookings yet
-- and has no attorneys seeded: nothing can be booked until resources are added.
--
-- Design rules
--   * Server-side only. Row level security is on for every table and no policy
--     is granted to anon or authenticated; the app calls the functions below
--     with the service role from its own API routes.
--   * One active allocation per resource per occupied interval, enforced by an
--     exclusion constraint on a half-open tstzrange. Two requests for the last
--     time cannot both succeed, whatever the application does.
--   * Office hours, notice, horizon and the slot grid are validated by the
--     application engine (src/lib/scheduler/availability.ts) before these
--     functions are called. The database guards overlap, ownership, expiry,
--     versions and replays.
--   * This database belongs to the law firm alone. Nothing here is shared with
--     the title company's project.

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create table sched_services (
  id                  text primary key,
  name                text not null,
  duration_min        integer not null check (duration_min > 0),
  buffer_after_min    integer not null default 0 check (buffer_after_min >= 0),
  step_min            integer not null check (step_min > 0),
  notice_business_min integer not null default 0,
  horizon_days        integer not null check (horizon_days > 0),
  active              boolean not null default true,
  version             integer not null default 1,
  effective_from      timestamptz not null default now()
);

create table sched_resources (
  id              text primary key,
  kind            text not null check (kind in ('attorney', 'staff', 'notary', 'witness', 'room')),
  display_name    text not null,
  time_zone       text not null default 'America/New_York',
  sync_state      text not null default 'ok' check (sync_state in ('ok', 'stale')),
  sync_checked_at timestamptz,
  active          boolean not null default true
);

create table sched_service_resources (
  service_id  text not null references sched_services (id),
  resource_id text not null references sched_resources (id),
  priority    integer not null default 0,
  primary key (service_id, resource_id)
);

create table sched_office_hours (
  weekday     smallint not null check (weekday between 0 and 6),
  open_local  time not null,
  close_local time not null,
  primary key (weekday, open_local),
  check (close_local > open_local)
);

create table sched_closures (
  local_date date primary key,
  reason     text
);

-- ---------------------------------------------------------------------------
-- Bookings. Contact details live apart from the appointment record.
-- ---------------------------------------------------------------------------

create table sched_contacts (
  id               uuid primary key default gen_random_uuid(),
  first_name       text not null,
  last_name        text not null,
  phone            text not null,
  email            text not null,
  language         text not null check (language in ('en', 'es', 'ru', 'uk')),
  sms_consent      boolean not null default false,
  verified_channel text not null check (verified_channel in ('email', 'sms')),
  created_at       timestamptz not null default now()
);

create sequence sched_ref_seq start 1042;

create table sched_appointments (
  id                 uuid primary key default gen_random_uuid(),
  public_ref         text not null unique,
  service_id         text not null references sched_services (id),
  contact_id         uuid not null references sched_contacts (id),
  topic              text not null check (topic in ('wills-trusts', 'real-estate', 'deed-review', 'help-me-choose')),
  starts_at          timestamptz not null,
  status             text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  version            integer not null default 1,
  origin             text not null default 'web',
  external_event_key text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table sched_holds (
  id          uuid primary key default gen_random_uuid(),
  service_id  text not null references sched_services (id),
  session_key text not null,
  starts_at   timestamptz not null,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index sched_holds_session_idx on sched_holds (session_key);
create index sched_holds_expiry_idx on sched_holds (expires_at);

create table sched_allocations (
  id             uuid primary key default gen_random_uuid(),
  resource_id    text not null references sched_resources (id),
  during         tstzrange not null,
  kind           text not null check (kind in ('hold', 'appointment', 'block', 'external')),
  hold_id        uuid references sched_holds (id) on delete cascade,
  appointment_id uuid references sched_appointments (id),
  note           text,
  created_at     timestamptz not null default now(),
  check (not isempty(during) and lower_inc(during) and not upper_inc(during)),
  check (
    (kind = 'hold' and hold_id is not null and appointment_id is null) or
    (kind = 'appointment' and appointment_id is not null and hold_id is null) or
    (kind in ('block', 'external') and hold_id is null and appointment_id is null)
  ),
  -- The invariant the whole system rests on.
  constraint sched_no_double_booking exclude using gist (resource_id with =, during with &&)
);
create index sched_allocations_appointment_idx on sched_allocations (appointment_id);

create table sched_callbacks (
  id         uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  first_name text not null,
  phone      text not null,
  language   text not null check (language in ('en', 'es', 'ru', 'uk')),
  topic      text not null,
  status     text not null default 'open' check (status in ('open', 'assigned', 'done')),
  owner      text,
  created_at timestamptz not null default now()
);
create sequence sched_callback_seq start 8;

create table sched_jobs (
  id             uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references sched_appointments (id),
  kind           text not null check (kind in ('confirmation', 'reminder-day-before', 'reminder-same-day', 'cancellation')),
  channel        text not null check (channel in ('email', 'sms')),
  run_at         timestamptz not null,
  status         text not null default 'pending' check (status in ('pending', 'sent', 'cancelled', 'failed')),
  -- A worker checks the appointment's status and version again before sending.
  for_version    integer not null,
  created_at     timestamptz not null default now()
);
create index sched_jobs_due_idx on sched_jobs (run_at) where status = 'pending';

create table sched_idempotency (
  key        text primary key,
  operation  text not null,
  result     jsonb not null,
  created_at timestamptz not null default now()
);

create table sched_audit (
  id             bigint generated always as identity primary key,
  at             timestamptz not null default now(),
  actor          text not null,
  action         text not null,
  appointment_id uuid,
  prior          jsonb,
  detail         jsonb
);

-- ---------------------------------------------------------------------------
-- Lock everything down: no direct table access from the browser roles.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and tablename like 'sched\_%' escape '\'
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Operations. Each one is a single transaction.
-- ---------------------------------------------------------------------------

create or replace function sched_enqueue_jobs(p_appointment uuid, p_starts timestamptz, p_sms boolean, p_version integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into sched_jobs (appointment_id, kind, channel, run_at, for_version)
  select p_appointment, j.kind, j.channel, j.run_at, p_version
  from (values
    ('confirmation',        'email',                                    now()),
    ('reminder-day-before', 'email',                                    p_starts - interval '24 hours'),
    ('reminder-same-day',   case when p_sms then 'sms' else 'email' end, p_starts - interval '2 hours')
  ) as j (kind, channel, run_at)
  where j.run_at >= now();  -- a reminder whose moment has passed is skipped, never sent late
end $$;

-- Hold a time for five minutes on the first free eligible resource.
create or replace function sched_place_hold(p_service text, p_starts timestamptz, p_session text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_service  sched_services;
  v_need     tstzrange;
  v_hold     uuid;
  v_expires  timestamptz := now() + interval '5 minutes';
  v_resource text;
  v_eligible integer := 0;
begin
  select * into v_service from sched_services where id = p_service and active;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'invalid-slot');
  end if;

  delete from sched_holds where expires_at <= now();          -- lapsed holds free their time
  delete from sched_holds where session_key = p_session;      -- one hold per session

  v_need := tstzrange(p_starts, p_starts + make_interval(mins => v_service.duration_min + v_service.buffer_after_min), '[)');
  insert into sched_holds (service_id, session_key, starts_at, expires_at)
  values (p_service, p_session, p_starts, v_expires) returning id into v_hold;

  for v_resource in
    select sr.resource_id
    from sched_service_resources sr
    join sched_resources r on r.id = sr.resource_id
    where sr.service_id = p_service and r.active and r.sync_state = 'ok'
    order by sr.priority, sr.resource_id                      -- stable order
  loop
    v_eligible := v_eligible + 1;
    begin
      insert into sched_allocations (resource_id, during, kind, hold_id)
      values (v_resource, v_need, 'hold', v_hold);
      return jsonb_build_object('ok', true, 'hold_id', v_hold, 'resource_id', v_resource,
                                'starts_at', p_starts, 'expires_at', v_expires);
    exception when exclusion_violation then
      null;                                                   -- taken: try the next resource
    end;
  end loop;

  delete from sched_holds where id = v_hold;
  return jsonb_build_object('ok', false, 'reason', case when v_eligible = 0 then 'paused' else 'unavailable' end);
end $$;

-- Turn a live hold into a confirmed appointment, once.
create or replace function sched_confirm(p_hold uuid, p_session text, p_key text, p_contact jsonb, p_topic text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_replay   jsonb;
  v_hold     sched_holds;
  v_resource text;
  v_contact  uuid;
  v_appt     uuid;
  v_ref      text;
  v_result   jsonb;
begin
  select result into v_replay from sched_idempotency where key = p_key;
  if found then return v_replay; end if;

  select * into v_hold from sched_holds where id = p_hold for update;
  if not found or v_hold.expires_at <= now() then
    delete from sched_holds where id = p_hold;
    return jsonb_build_object('status', 'expired');
  end if;
  if v_hold.session_key <> p_session then
    return jsonb_build_object('status', 'not-owner');
  end if;
  if coalesce(p_contact ->> 'verified_channel', '') not in ('email', 'sms') then
    return jsonb_build_object('status', 'unverified');
  end if;

  select a.resource_id into v_resource from sched_allocations a where a.hold_id = p_hold;
  if exists (select 1 from sched_resources r where r.id = v_resource and r.sync_state <> 'ok') then
    delete from sched_holds where id = p_hold;
    return jsonb_build_object('status', 'paused');
  end if;

  insert into sched_contacts (first_name, last_name, phone, email, language, sms_consent, verified_channel)
  values (p_contact ->> 'first_name', p_contact ->> 'last_name', p_contact ->> 'phone', p_contact ->> 'email',
          p_contact ->> 'language', coalesce((p_contact ->> 'sms_consent')::boolean, false), p_contact ->> 'verified_channel')
  returning id into v_contact;

  v_ref := 'MM-' || nextval('sched_ref_seq');
  insert into sched_appointments (public_ref, service_id, contact_id, topic, starts_at)
  values (v_ref, v_hold.service_id, v_contact, p_topic, v_hold.starts_at)
  returning id into v_appt;

  update sched_allocations set kind = 'appointment', appointment_id = v_appt, hold_id = null where hold_id = p_hold;
  delete from sched_holds where id = p_hold;

  perform sched_enqueue_jobs(v_appt, v_hold.starts_at, coalesce((p_contact ->> 'sms_consent')::boolean, false), 1);
  insert into sched_audit (actor, action, appointment_id, detail)
  values ('visitor', 'confirmed', v_appt, jsonb_build_object('starts_at', v_hold.starts_at, 'resource_id', v_resource));

  v_result := jsonb_build_object('status', 'confirmed', 'ref', v_ref, 'version', 1,
                                 'starts_at', v_hold.starts_at, 'resource_id', v_resource);
  insert into sched_idempotency (key, operation, result) values (p_key, 'confirm', v_result);
  return v_result;
end $$;

-- Move a booking onto a held time. Every failure returns before anything changes.
create or replace function sched_reschedule(p_ref text, p_version integer, p_hold uuid, p_session text, p_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_replay   jsonb;
  v_appt     sched_appointments;
  v_hold     sched_holds;
  v_resource text;
  v_sms      boolean;
  v_result   jsonb;
begin
  select result into v_replay from sched_idempotency where key = p_key;
  if found then return v_replay; end if;

  select * into v_appt from sched_appointments where public_ref = p_ref for update;
  if not found then return jsonb_build_object('status', 'not-found'); end if;
  if v_appt.status = 'cancelled' then return jsonb_build_object('status', 'cancelled'); end if;
  if v_appt.version <> p_version then return jsonb_build_object('status', 'stale'); end if;

  select * into v_hold from sched_holds where id = p_hold for update;
  if not found or v_hold.expires_at <= now() then return jsonb_build_object('status', 'expired'); end if;
  if v_hold.session_key <> p_session then return jsonb_build_object('status', 'not-owner'); end if;

  select a.resource_id into v_resource from sched_allocations a where a.hold_id = p_hold;

  delete from sched_allocations where appointment_id = v_appt.id;
  update sched_allocations set kind = 'appointment', appointment_id = v_appt.id, hold_id = null where hold_id = p_hold;
  delete from sched_holds where id = p_hold;

  update sched_appointments
     set starts_at = v_hold.starts_at, version = version + 1, updated_at = now()
   where id = v_appt.id;
  update sched_jobs set status = 'cancelled' where appointment_id = v_appt.id and status = 'pending';
  select sms_consent into v_sms from sched_contacts where id = v_appt.contact_id;
  perform sched_enqueue_jobs(v_appt.id, v_hold.starts_at, v_sms, v_appt.version + 1);

  insert into sched_audit (actor, action, appointment_id, prior, detail)
  values ('visitor', 'moved', v_appt.id,
          jsonb_build_object('starts_at', v_appt.starts_at, 'version', v_appt.version),
          jsonb_build_object('starts_at', v_hold.starts_at, 'resource_id', v_resource));

  v_result := jsonb_build_object('status', 'moved', 'ref', p_ref, 'version', v_appt.version + 1,
                                 'starts_at', v_hold.starts_at, 'resource_id', v_resource);
  insert into sched_idempotency (key, operation, result) values (p_key, 'reschedule', v_result);
  return v_result;
end $$;

-- Cancel deliberately. An out-of-date version changes nothing.
create or replace function sched_cancel(p_ref text, p_version integer, p_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_replay jsonb;
  v_appt   sched_appointments;
  v_result jsonb;
begin
  select result into v_replay from sched_idempotency where key = p_key;
  if found then return v_replay; end if;

  select * into v_appt from sched_appointments where public_ref = p_ref for update;
  if not found then return jsonb_build_object('status', 'not-found'); end if;
  if v_appt.status = 'cancelled' or v_appt.version <> p_version then
    return jsonb_build_object('status', 'stale');
  end if;

  update sched_appointments set status = 'cancelled', version = version + 1, updated_at = now() where id = v_appt.id;
  delete from sched_allocations where appointment_id = v_appt.id;
  update sched_jobs set status = 'cancelled' where appointment_id = v_appt.id and status = 'pending';
  insert into sched_jobs (appointment_id, kind, channel, run_at, for_version)
  values (v_appt.id, 'cancellation', 'email', now(), v_appt.version + 1);
  insert into sched_audit (actor, action, appointment_id, prior)
  values ('visitor', 'cancelled', v_appt.id, jsonb_build_object('starts_at', v_appt.starts_at, 'version', v_appt.version));

  v_result := jsonb_build_object('status', 'cancelled', 'ref', p_ref, 'version', v_appt.version + 1);
  insert into sched_idempotency (key, operation, result) values (p_key, 'cancel', v_result);
  return v_result;
end $$;

-- A callback is its own record with its own reference; it never implies a booking.
create or replace function sched_request_callback(p_first_name text, p_phone text, p_language text, p_topic text, p_key text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_replay jsonb;
  v_ref    text;
  v_result jsonb;
begin
  select result into v_replay from sched_idempotency where key = p_key;
  if found then return v_replay; end if;
  v_ref := 'CB-' || lpad(nextval('sched_callback_seq')::text, 2, '0');
  insert into sched_callbacks (public_ref, first_name, phone, language, topic)
  values (v_ref, p_first_name, p_phone, p_language, p_topic);
  insert into sched_audit (actor, action, detail) values ('visitor', 'callback-requested', jsonb_build_object('ref', v_ref));
  v_result := jsonb_build_object('ref', v_ref);
  insert into sched_idempotency (key, operation, result) values (p_key, 'callback', v_result);
  return v_result;
end $$;

-- Functions are callable by the service role only.
revoke all on function sched_enqueue_jobs(uuid, timestamptz, boolean, integer) from public, anon, authenticated;
revoke all on function sched_place_hold(text, timestamptz, text) from public, anon, authenticated;
revoke all on function sched_confirm(uuid, text, text, jsonb, text) from public, anon, authenticated;
revoke all on function sched_reschedule(text, integer, uuid, text, text) from public, anon, authenticated;
revoke all on function sched_cancel(text, integer, text) from public, anon, authenticated;
revoke all on function sched_request_callback(text, text, text, text, text) from public, anon, authenticated;
grant execute on function sched_place_hold(text, timestamptz, text) to service_role;
grant execute on function sched_confirm(uuid, text, text, jsonb, text) to service_role;
grant execute on function sched_reschedule(text, integer, uuid, text, text) to service_role;
grant execute on function sched_cancel(text, integer, text) to service_role;
grant execute on function sched_request_callback(text, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Release-one seed. PROPOSED values; confirm with the firm before a pilot.
-- ---------------------------------------------------------------------------

insert into sched_services (id, name, duration_min, buffer_after_min, step_min, notice_business_min, horizon_days)
values ('initial-call', 'Free initial attorney call', 20, 10, 30, 240, 21);

insert into sched_office_hours (weekday, open_local, close_local)
select d, time '09:00', time '17:00' from generate_series(1, 5) as d;
