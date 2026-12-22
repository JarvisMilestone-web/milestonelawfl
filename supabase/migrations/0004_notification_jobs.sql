-- Milestone Scheduler · release one · sending the queued notices
--
-- STATUS: applied to "milestonelaw-prod" on 2026-12-21 (in two steps: the
-- first without queued_at in the claim, the second adding it) and checked
-- there with supabase/tests/ledger_contract.sql, cases 26-36.
--
-- sched_jobs already records what should be sent and when (0001). This adds
-- what a sender needs: a way to take due jobs without two senders taking the
-- same one, a way to record the outcome, and a lookup for the manage link.
--
-- Rules
--   * A job is taken under a five-minute lease. A sender that dies mid-send
--     loses the lease and the job is offered again; the email provider is given
--     the job id as an idempotency key, so a retry cannot deliver twice.
--   * A job is checked against the appointment at the moment it is taken. If
--     the booking has moved on (a newer version, or cancelled), the job is
--     withdrawn instead of sent.
--   * Nothing is sent late. A confirmation or reminder for a call that has
--     already started is withdrawn; a day-before reminder is withdrawn once the
--     same-day reminder is due, so the two never arrive together.
--   * A taken job carries the moment it was queued. The sender stamps the
--     message from that, not from the clock, so a retry is byte-for-byte the
--     same request and the provider can recognise it.
--   * A failed send backs off (2, 4, 8, 16 minutes) and is marked failed after
--     five attempts, where staff can see it.

alter table sched_jobs
  add column attempts     integer not null default 0,
  add column locked_until timestamptz,
  add column sent_at      timestamptz,
  add column last_error   text,
  add column provider_id  text;

-- Take up to p_limit due jobs. With p_ref, only that booking's jobs.
create or replace function sched_claim_jobs(p_limit integer default 20, p_ref text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_out  jsonb := '[]'::jsonb;
  v_row  record;
  v_skip text;
begin
  for v_row in
    select j.id, j.kind, j.channel, j.for_version, j.attempts, j.created_at,
           a.public_ref, a.status as appt_status, a.version as appt_version, a.starts_at,
           c.first_name, c.email, c.language, s.duration_min
    from sched_jobs j
    join sched_appointments a on a.id = j.appointment_id
    join sched_contacts c on c.id = a.contact_id
    join sched_services s on s.id = a.service_id
    where j.status = 'pending'
      and j.run_at <= now()
      and (j.locked_until is null or j.locked_until <= now())
      and (p_ref is null or a.public_ref = p_ref)
    order by j.run_at, j.created_at
    limit greatest(1, least(coalesce(p_limit, 20), 50))
    for update of j skip locked
  loop
    v_skip := case
      when v_row.for_version <> v_row.appt_version then 'superseded'
      when v_row.kind = 'cancellation' and v_row.appt_status <> 'cancelled' then 'superseded'
      when v_row.kind <> 'cancellation' and v_row.appt_status <> 'confirmed' then 'superseded'
      when v_row.kind <> 'cancellation' and now() >= v_row.starts_at then 'too-late'
      when v_row.kind = 'reminder-day-before' and now() >= v_row.starts_at - interval '2 hours' then 'too-late'
      else null
    end;
    if v_skip is not null then
      update sched_jobs set status = 'cancelled', last_error = v_skip, locked_until = null where id = v_row.id;
      continue;
    end if;

    update sched_jobs set attempts = attempts + 1, locked_until = now() + interval '5 minutes' where id = v_row.id;
    v_out := v_out || jsonb_build_object(
      'job_id', v_row.id, 'kind', v_row.kind, 'channel', v_row.channel,
      'ref', v_row.public_ref, 'version', v_row.for_version,
      'starts_at', v_row.starts_at, 'duration_min', v_row.duration_min,
      'first_name', v_row.first_name, 'email', v_row.email, 'language', v_row.language,
      'attempt', v_row.attempts + 1, 'queued_at', v_row.created_at);
  end loop;
  return v_out;
end $$;

-- Record what happened to a taken job.
create or replace function sched_finish_job(p_job uuid, p_ok boolean, p_detail text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_job sched_jobs;
begin
  select * into v_job from sched_jobs where id = p_job for update;
  if not found then return jsonb_build_object('status', 'not-found'); end if;
  -- Withdrawn while it was being sent (the booking changed): leave it as it is.
  if v_job.status <> 'pending' then return jsonb_build_object('status', v_job.status); end if;

  if p_ok then
    update sched_jobs
       set status = 'sent', sent_at = now(), provider_id = left(p_detail, 200), locked_until = null, last_error = null
     where id = p_job;
    insert into sched_audit (actor, action, appointment_id, detail)
    values ('system', 'notice-sent', v_job.appointment_id,
            jsonb_build_object('kind', v_job.kind, 'channel', v_job.channel, 'attempt', v_job.attempts));
    return jsonb_build_object('status', 'sent');
  end if;

  if v_job.attempts >= 5 then
    update sched_jobs set status = 'failed', last_error = left(p_detail, 300), locked_until = null where id = p_job;
    insert into sched_audit (actor, action, appointment_id, detail)
    values ('system', 'notice-failed', v_job.appointment_id,
            jsonb_build_object('kind', v_job.kind, 'channel', v_job.channel, 'attempts', v_job.attempts));
    return jsonb_build_object('status', 'failed');
  end if;

  update sched_jobs
     set last_error = left(p_detail, 300),
         locked_until = now() + make_interval(mins => (2 ^ v_job.attempts)::integer)
   where id = p_job;
  return jsonb_build_object('status', 'retry');
end $$;

-- What the manage link needs to show a booking. No contact details leave here.
create or replace function sched_get_appointment(p_ref text)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select jsonb_build_object('found', true, 'ref', a.public_ref, 'status', a.status,
                               'version', a.version, 'starts_at', a.starts_at)
       from sched_appointments a where a.public_ref = p_ref),
    jsonb_build_object('found', false));
$$;

revoke all on function sched_claim_jobs(integer, text) from public, anon, authenticated;
revoke all on function sched_finish_job(uuid, boolean, text) from public, anon, authenticated;
revoke all on function sched_get_appointment(text) from public, anon, authenticated;
grant execute on function sched_claim_jobs(integer, text) to service_role;
grant execute on function sched_finish_job(uuid, boolean, text) to service_role;
grant execute on function sched_get_appointment(text) to service_role;
