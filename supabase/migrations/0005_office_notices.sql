-- Milestone Scheduler · release one · telling the office
--
-- STATUS: applied to "milestonelaw-prod" on 2026-12-22 and checked there with
-- supabase/tests/ledger_contract.sql: 45 of 45 cases, 37-45 covering this file.
--
-- Until now a booking or a callback request was stored and the visitor was
-- emailed, but nothing told the firm's staff. This adds an outbox of office
-- notices: one row for every call booked, moved or cancelled and for every
-- callback request, emailed to the office by the timed sender.
--
-- Rules
--   * The rows are written by triggers on sched_appointments and
--     sched_callbacks, in the same transaction as the change. A change cannot
--     commit without its notice, whichever function or person made it.
--   * Each row carries a snapshot of what the office needs to act: the
--     reference, the time, the name and how to reach the person. The snapshot
--     is taken at the moment of the change, so a later edit cannot rewrite
--     what the office was told.
--   * A notice is taken under a five-minute lease and retried with the same
--     back-off as visitor notices (2, 4, 8, 16 minutes). After five attempts it
--     is marked failed, where it can be seen and sent again by hand.
--   * The table is closed to the browser roles like every other sched_ table.

create table sched_office_notices (
  id           uuid primary key default gen_random_uuid(),
  -- The order things happened in, even within one transaction.
  seq          bigint generated always as identity,
  kind         text not null check (kind in ('booked', 'moved', 'cancelled', 'callback')),
  public_ref   text not null,
  detail       jsonb not null,
  status       text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts     integer not null default 0,
  locked_until timestamptz,
  sent_at      timestamptz,
  last_error   text,
  created_at   timestamptz not null default now()
);
create index sched_office_notices_due_idx on sched_office_notices (seq) where status = 'pending';

alter table sched_office_notices enable row level security;
revoke all on sched_office_notices from anon, authenticated;

-- A call was booked, moved or cancelled.
create or replace function sched_note_appointment()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_kind text;
  v_c    sched_contacts;
begin
  if tg_op = 'INSERT' then
    v_kind := case when new.status = 'confirmed' then 'booked' else null end;
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    v_kind := 'cancelled';
  elsif new.status = 'confirmed' and new.starts_at <> old.starts_at then
    v_kind := 'moved';
  end if;
  if v_kind is null then return new; end if;

  select * into v_c from sched_contacts where id = new.contact_id;
  insert into sched_office_notices (kind, public_ref, detail)
  values (v_kind, new.public_ref, jsonb_build_object(
    'first_name', v_c.first_name, 'last_name', v_c.last_name,
    'phone', v_c.phone, 'email', v_c.email, 'language', v_c.language,
    'topic', new.topic, 'starts_at', new.starts_at,
    'prior_starts_at', case when tg_op = 'UPDATE' and v_kind = 'moved' then old.starts_at else null end));
  return new;
end $$;

create trigger sched_appointments_office_notice
  after insert or update on sched_appointments
  for each row execute function sched_note_appointment();

-- Someone asked to be called back.
create or replace function sched_note_callback()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into sched_office_notices (kind, public_ref, detail)
  values ('callback', new.public_ref, jsonb_build_object(
    'first_name', new.first_name, 'phone', new.phone,
    'language', new.language, 'topic', new.topic));
  return new;
end $$;

create trigger sched_callbacks_office_notice
  after insert on sched_callbacks
  for each row execute function sched_note_callback();

-- Take up to p_limit office notices that are due.
create or replace function sched_claim_office_notices(p_limit integer default 20)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_out jsonb := '[]'::jsonb;
  v_row sched_office_notices;
begin
  for v_row in
    select * from sched_office_notices
    where status = 'pending' and (locked_until is null or locked_until <= now())
    order by seq
    limit greatest(1, least(coalesce(p_limit, 20), 50))
    for update skip locked
  loop
    update sched_office_notices
       set attempts = attempts + 1, locked_until = now() + interval '5 minutes'
     where id = v_row.id;
    v_out := v_out || (v_row.detail || jsonb_build_object(
      'id', v_row.id, 'kind', v_row.kind, 'ref', v_row.public_ref,
      'attempt', v_row.attempts + 1, 'created_at', v_row.created_at));
  end loop;
  return v_out;
end $$;

-- Record what happened to a taken office notice.
create or replace function sched_finish_office_notice(p_id uuid, p_ok boolean, p_detail text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_row sched_office_notices;
begin
  select * into v_row from sched_office_notices where id = p_id for update;
  if not found then return jsonb_build_object('status', 'not-found'); end if;
  if v_row.status <> 'pending' then return jsonb_build_object('status', v_row.status); end if;

  if p_ok then
    update sched_office_notices
       set status = 'sent', sent_at = now(), locked_until = null, last_error = null
     where id = p_id;
    return jsonb_build_object('status', 'sent');
  end if;

  if v_row.attempts >= 5 then
    update sched_office_notices set status = 'failed', last_error = left(p_detail, 300), locked_until = null where id = p_id;
    insert into sched_audit (actor, action, detail)
    values ('system', 'office-notice-failed', jsonb_build_object('kind', v_row.kind, 'ref', v_row.public_ref, 'attempts', v_row.attempts));
    return jsonb_build_object('status', 'failed');
  end if;

  update sched_office_notices
     set last_error = left(p_detail, 300),
         locked_until = now() + make_interval(mins => (2 ^ v_row.attempts)::integer)
   where id = p_id;
  return jsonb_build_object('status', 'retry');
end $$;

revoke all on function sched_note_appointment() from public, anon, authenticated;
revoke all on function sched_note_callback() from public, anon, authenticated;
revoke all on function sched_claim_office_notices(integer) from public, anon, authenticated;
revoke all on function sched_finish_office_notice(uuid, boolean, text) from public, anon, authenticated;
grant execute on function sched_claim_office_notices(integer) to service_role;
grant execute on function sched_finish_office_notice(uuid, boolean, text) to service_role;
