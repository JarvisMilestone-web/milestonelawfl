-- Reservation ledger contract test.
--
-- Run against a database that has the scheduler migrations applied. The block
-- creates two test attorneys, exercises every operation, then RAISES its report
-- on purpose so that everything it did is rolled back. A result that starts
-- with "LEDGER_REPORT" and shows "pass": true on all 66 lines is a pass.
-- Cases 01-25 cover the ledger (0001-0003); 26-36 cover sending the queued
-- notices and the manage-link lookup (0004); 37-45 cover telling the office
-- (0005); 46-48 cover the request limits (0006); 49-52 cover what the staff
-- desk reads and its callback queue (0008, and the call's line from 0010);
-- 53-59 cover time off the calendar (0009); 60-66 cover what became of a call
-- and the funnel (0011). On a database without 0009, or without 0011, that
-- group of seven is replaced by one line that says it was not run, with
-- "pass": null.
--
-- Last run in full on "milestonelaw-prod": 2026-12-31, 66 of 66, with nothing
-- left behind and both sequences put back.
--
-- The two sequences still advance (sequences do not roll back).
-- On a database with no real bookings, reset them afterwards:
--   alter sequence sched_ref_seq restart with 1042;
--   alter sequence sched_callback_seq restart with 8;
-- Never reset them once real bookings exist.

do $$
declare
  r jsonb := '[]'::jsonb;
  x timestamptz := date_trunc('day', now()) + interval '10 days 15 hours';
  y timestamptz := date_trunc('day', now()) + interval '11 days 15 hours';
  h1 jsonb; h2 jsonb; h3 jsonb; h4 jsonb; h5 jsonb; h6 jsonb; h7 jsonb; hy jsonb;
  c1 jsonb; c1b jsonb; res jsonb; res2 jsonb; ref text; n int; n2 int; ok boolean;
  z timestamptz := date_trunc('day', now()) + interval '12 days 15 hours';
  w timestamptz := date_trunc('day', now()) + interval '13 days 15 hours';
  hz jsonb; c2 jsonb; c3 jsonb; ref2 text; ref3 text; jb jsonb; jid uuid; jid2 uuid; st text; i int;
  v timestamptz := date_trunc('day', now()) + interval '17 days 15 hours';
  ho jsonb; co jsonb; refo text;
  u timestamptz := date_trunc('day', now()) + interval '19 days 15 hours';
  hd jsonb; cd jsonb; refd text; cbref text; rid text; bid uuid; hb jsonb; d date;
  ins jsonb; cell jsonb; oc text; ob text;
  mo text := to_char(now() at time zone 'America/New_York', 'YYYY-MM');
  contact jsonb := '{"first_name":"Test","last_name":"Visitor","phone":"(954) 555-0142","email":"test@example.com","language":"en","sms_consent":false,"verified_channel":"email"}';
begin
  -- The real calendar has its own call line (0007). Set it aside for this run,
  -- so the cases below see exactly the two test attorneys. The block rolls
  -- back at the end, which puts it back.
  delete from sched_service_resources where service_id = 'initial-call';
  insert into sched_resources (id, kind, display_name) values ('test-att-1','attorney','Test attorney 1'), ('test-att-2','attorney','Test attorney 2');
  insert into sched_service_resources (service_id, resource_id, priority) values ('initial-call','test-att-1',1), ('initial-call','test-att-2',2);

  h1 := sched_place_hold('initial-call', x, 's1');
  r := r || jsonb_build_object('t','01 first hold gets attorney 1','pass', (h1->>'ok')::boolean and h1->>'resource_id' = 'test-att-1');
  h2 := sched_place_hold('initial-call', x, 's2');
  r := r || jsonb_build_object('t','02 second visitor gets attorney 2','pass', (h2->>'ok')::boolean and h2->>'resource_id' = 'test-att-2');
  h3 := sched_place_hold('initial-call', x, 's3');
  r := r || jsonb_build_object('t','03 third visitor is refused','pass', not (h3->>'ok')::boolean and h3->>'reason' = 'unavailable');
  h4 := sched_place_hold('initial-call', x + interval '15 minutes', 's4');
  r := r || jsonb_build_object('t','04 offset start overlapping the buffer is refused','pass', not (h4->>'ok')::boolean);
  h5 := sched_place_hold('initial-call', x + interval '30 minutes', 's5');
  r := r || jsonb_build_object('t','05 adjacent time is allowed','pass', (h5->>'ok')::boolean);

  res := sched_confirm((h2->>'hold_id')::uuid, 's2', 'k-unv', contact - 'verified_channel', 'wills-trusts');
  r := r || jsonb_build_object('t','06 unverified contact cannot confirm','pass', res->>'status' = 'unverified');
  res := sched_confirm((h2->>'hold_id')::uuid, 'zz', 'k-own', contact, 'wills-trusts');
  r := r || jsonb_build_object('t','07 another session cannot confirm the hold','pass', res->>'status' = 'not-owner');

  c1 := sched_confirm((h1->>'hold_id')::uuid, 's1', 'k1', contact, 'wills-trusts');
  ref := c1->>'ref';
  r := r || jsonb_build_object('t','08 confirm creates one reference at version 1','pass', c1->>'status' = 'confirmed' and (c1->>'version')::int = 1, 'ref', ref);
  c1b := sched_confirm((h1->>'hold_id')::uuid, 's1', 'k1', contact, 'wills-trusts');
  select count(*) into n from sched_appointments;
  r := r || jsonb_build_object('t','09 replayed confirmation returns the same answer, one appointment','pass', c1b = c1 and n = 1);
  select count(*) into n from sched_jobs j join sched_appointments a on a.id = j.appointment_id where a.public_ref = ref and j.status = 'pending';
  r := r || jsonb_build_object('t','10 three notices queued','pass', n = 3);

  update sched_holds set expires_at = now() - interval '1 minute' where id = (h2->>'hold_id')::uuid;
  res := sched_confirm((h2->>'hold_id')::uuid, 's2', 'k2', contact, 'real-estate');
  r := r || jsonb_build_object('t','11 expired hold cannot confirm','pass', res->>'status' = 'expired');
  h6 := sched_place_hold('initial-call', x, 's6');
  r := r || jsonb_build_object('t','12 lapsed hold frees the time','pass', (h6->>'ok')::boolean and h6->>'resource_id' = 'test-att-2');

  hy := sched_place_hold('initial-call', y, 's1');
  update sched_holds set expires_at = now() - interval '1 minute' where id = (hy->>'hold_id')::uuid;
  res := sched_reschedule(ref, 1, (hy->>'hold_id')::uuid, 's1', 'm-fail');
  select (starts_at = x and version = 1 and status = 'confirmed') into ok from sched_appointments where public_ref = ref;
  r := r || jsonb_build_object('t','13 failed move leaves the original booked','pass', res->>'status' = 'expired' and ok);

  hy := sched_place_hold('initial-call', y, 's1');
  res := sched_reschedule(ref, 1, (hy->>'hold_id')::uuid, 's1', 'm-ok');
  select (starts_at = y and version = 2) into ok from sched_appointments where public_ref = ref;
  r := r || jsonb_build_object('t','14 move keeps the reference and bumps the version','pass', res->>'status' = 'moved' and res->>'ref' = ref and ok);
  h7 := sched_place_hold('initial-call', x, 's7');
  r := r || jsonb_build_object('t','15 first time is released after the move','pass', (h7->>'ok')::boolean and h7->>'resource_id' = 'test-att-1');
  select count(*) filter (where j.status = 'cancelled'), count(*) filter (where j.status = 'pending') into n, n2
    from sched_jobs j join sched_appointments a on a.id = j.appointment_id where a.public_ref = ref;
  r := r || jsonb_build_object('t','16 old notices withdrawn, new ones queued','pass', n = 3 and n2 = 3);

  res := sched_cancel(ref, 1, 'c-stale');
  r := r || jsonb_build_object('t','17 out-of-date cancel changes nothing','pass', res->>'status' = 'stale');
  res := sched_cancel(ref, 2, 'c-ok');
  res2 := sched_cancel(ref, 2, 'c-ok');
  r := r || jsonb_build_object('t','18 cancel succeeds once and replays identically','pass', res->>'status' = 'cancelled' and (res->>'version')::int = 3 and res2 = res);
  select count(*) filter (where j.status = 'pending' and j.kind <> 'cancellation'), count(*) filter (where j.status = 'pending' and j.kind = 'cancellation') into n2, n
    from sched_jobs j join sched_appointments a on a.id = j.appointment_id where a.public_ref = ref;
  r := r || jsonb_build_object('t','19 cancel withdraws reminders and queues one notice','pass', n2 = 0 and n = 1);
  select count(*) into n from sched_allocations a join sched_appointments p on p.id = a.appointment_id where p.public_ref = ref;
  r := r || jsonb_build_object('t','20 cancelled booking holds no time','pass', n = 0);

  begin
    insert into sched_allocations (resource_id, during, kind) values ('test-att-1', tstzrange(x, x + interval '30 minutes', '[)'), 'block');
    ok := false;
  exception when exclusion_violation then
    ok := true;
  end;
  r := r || jsonb_build_object('t','21 database itself refuses an overlapping allocation','pass', ok);

  update sched_resources set sync_state = 'stale' where id like 'test-att-%';
  res := sched_place_hold('initial-call', y + interval '1 hour', 's8');
  r := r || jsonb_build_object('t','22 stale calendar pauses new bookings','pass', not (res->>'ok')::boolean and res->>'reason' = 'paused');
  res := sched_request_callback('Test', '(954) 555-0142', 'ru', 'real-estate', 'cb1');
  r := r || jsonb_build_object('t','23 callback still works and gets its own reference','pass', res->>'ref' like 'CB-%', 'ref', res->>'ref');

  ok := not has_table_privilege('anon', 'public.sched_appointments', 'select')
    and not has_table_privilege('authenticated', 'public.sched_contacts', 'select')
    and not has_function_privilege('anon', 'public.sched_place_hold(text,timestamptz,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_confirm(uuid,text,text,jsonb,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_place_hold(text,timestamptz,text)', 'execute');
  r := r || jsonb_build_object('t','24 browser roles have no access; service role does','pass', ok);
  select bool_and(rowsecurity), count(*) into ok, n from pg_tables where schemaname = 'public' and tablename like 'sched\_%' escape '\';
  r := r || jsonb_build_object('t','25 row level security on every table','pass', ok, 'tables', n);

  -- ---- sending the queued notices (0004) ---------------------------------
  update sched_resources set sync_state = 'ok' where id like 'test-att-%';
  hz := sched_place_hold('initial-call', z, 'n1');
  c2 := sched_confirm((hz->>'hold_id')::uuid, 'n1', 'k-n1', contact, 'real-estate');
  ref2 := c2->>'ref';

  jb := sched_claim_jobs(20, ref2);
  jid := (jb->0->>'job_id')::uuid;
  r := r || jsonb_build_object('t','26 only the due notice is taken, with what the email needs','pass',
    jsonb_array_length(jb) = 1 and jb->0->>'kind' = 'confirmation' and jb->0->>'ref' = ref2
    and jb->0->>'email' = 'test@example.com' and jb->0->>'first_name' = 'Test' and jb->0->>'language' = 'en'
    and (jb->0->>'attempt')::int = 1 and (jb->0->>'version')::int = 1 and (jb->0->>'starts_at')::timestamptz = z
    and (jb->0->>'duration_min')::int = 20 and (jb->0->>'queued_at')::timestamptz <= now());
  r := r || jsonb_build_object('t','27 a second sender cannot take a leased job','pass', jsonb_array_length(sched_claim_jobs(20, ref2)) = 0);

  res := sched_finish_job(jid, false, 'provider 500');
  select (status = 'pending' and locked_until > now() + interval '1 minute' and last_error = 'provider 500') into ok from sched_jobs where id = jid;
  r := r || jsonb_build_object('t','28 a failed send backs off and stays queued','pass', res->>'status' = 'retry' and ok);

  update sched_jobs set locked_until = now() - interval '1 second' where id = jid;
  jb := sched_claim_jobs(20, ref2);
  res := sched_finish_job(jid, true, 'msg_123');
  select (status = 'sent' and sent_at is not null and provider_id = 'msg_123' and last_error is null) into ok from sched_jobs where id = jid;
  select count(*) into n from sched_audit where action = 'notice-sent' and detail->>'kind' = 'confirmation';
  r := r || jsonb_build_object('t','29 retry is attempt 2; success is recorded and audited','pass',
    (jb->0->>'attempt')::int = 2 and res->>'status' = 'sent' and ok and n = 1);

  res := sched_finish_job(jid, false, 'late failure');
  select status into st from sched_jobs where id = jid;
  r := r || jsonb_build_object('t','30 a sent notice is never offered or changed again','pass',
    jsonb_array_length(sched_claim_jobs(20, ref2)) = 0 and res->>'status' = 'sent' and st = 'sent');

  select j.id into jid2 from sched_jobs j join sched_appointments a on a.id = j.appointment_id
   where a.public_ref = ref2 and j.kind = 'reminder-day-before';
  update sched_jobs set run_at = now() - interval '1 minute' where id = jid2;
  for i in 1..5 loop
    update sched_jobs set locked_until = null where id = jid2;
    jb := sched_claim_jobs(20, ref2);
    res := sched_finish_job(jid2, false, 'mailbox unavailable');
  end loop;
  select (status = 'failed' and attempts = 5) into ok from sched_jobs where id = jid2;
  select count(*) into n from sched_audit where action = 'notice-failed';
  r := r || jsonb_build_object('t','31 five failed attempts mark the notice failed','pass', res->>'status' = 'failed' and ok and n = 1);

  update sched_jobs j set run_at = now() - interval '1 minute' from sched_appointments a
   where a.id = j.appointment_id and a.public_ref = ref2 and j.kind = 'reminder-same-day';
  update sched_appointments set version = version + 1 where public_ref = ref2;
  jb := sched_claim_jobs(20, ref2);
  select (j.status = 'cancelled' and j.last_error = 'superseded') into ok from sched_jobs j join sched_appointments a on a.id = j.appointment_id
   where a.public_ref = ref2 and j.kind = 'reminder-same-day';
  r := r || jsonb_build_object('t','32 a notice for an older version is withdrawn, not sent','pass', jsonb_array_length(jb) = 0 and ok);

  hz := sched_place_hold('initial-call', w, 'n2');
  c3 := sched_confirm((hz->>'hold_id')::uuid, 'n2', 'k-n2', contact, 'deed-review');
  ref3 := c3->>'ref';
  update sched_appointments set starts_at = now() + interval '90 minutes' where public_ref = ref3;
  update sched_jobs j set run_at = now() - interval '1 minute' from sched_appointments a where a.id = j.appointment_id and a.public_ref = ref3;
  jb := sched_claim_jobs(20, ref3);
  select (j.status = 'cancelled' and j.last_error = 'too-late') into ok from sched_jobs j join sched_appointments a on a.id = j.appointment_id
   where a.public_ref = ref3 and j.kind = 'reminder-day-before';
  r := r || jsonb_build_object('t','33 a day-before reminder is withdrawn once the same-day one is due','pass',
    jsonb_array_length(jb) = 2 and jb->0->>'kind' <> 'reminder-day-before' and jb->1->>'kind' <> 'reminder-day-before' and ok);

  jid := (jb->0->>'job_id')::uuid;
  res2 := sched_cancel(ref3, 1, 'c-n2');
  res := sched_finish_job(jid, true, 'msg_late');
  select status into st from sched_jobs where id = jid;
  jb := sched_claim_jobs(20, ref3);
  r := r || jsonb_build_object('t','34 a cancel withdraws notices in flight and sends one cancellation','pass',
    res2->>'status' = 'cancelled' and res->>'status' = 'cancelled' and st = 'cancelled'
    and jsonb_array_length(jb) = 1 and jb->0->>'kind' = 'cancellation' and (jb->0->>'version')::int = 2);

  res := sched_get_appointment(ref3);
  r := r || jsonb_build_object('t','35 the manage lookup shows status, version and time, and no contact details','pass',
    (res->>'found')::boolean and res->>'status' = 'cancelled' and (res->>'version')::int = 2 and res ? 'starts_at'
    and not (res ? 'email') and not (res ? 'phone') and not (res ? 'first_name')
    and not (sched_get_appointment('MM-0')->>'found')::boolean);

  ok := not has_function_privilege('anon', 'public.sched_claim_jobs(integer,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_finish_job(uuid,boolean,text)', 'execute')
    and not has_function_privilege('anon', 'public.sched_get_appointment(text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_claim_jobs(integer,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_finish_job(uuid,boolean,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_get_appointment(text)', 'execute');
  r := r || jsonb_build_object('t','36 only the service role can send or look up','pass', ok);

  -- ---- telling the office (0005) -------------------------------------------
  -- Everything above also wrote office notices. Start this part from none.
  delete from sched_office_notices;

  ho := sched_place_hold('initial-call', v, 'o1');
  co := sched_confirm((ho->>'hold_id')::uuid, 'o1', 'k-o1', contact, 'deed-review');
  refo := co->>'ref';
  select count(*) into n from sched_office_notices;
  select detail into res from sched_office_notices where public_ref = refo and kind = 'booked';
  r := r || jsonb_build_object('t','37 a booking tells the office once, with who and when','pass',
    n = 1 and res->>'first_name' = 'Test' and res->>'last_name' = 'Visitor' and res->>'phone' = '(954) 555-0142'
    and res->>'email' = 'test@example.com' and res->>'topic' = 'deed-review' and (res->>'starts_at')::timestamptz = v);

  res := sched_confirm((ho->>'hold_id')::uuid, 'o1', 'k-o1', contact, 'deed-review');
  select count(*) into n from sched_office_notices;
  r := r || jsonb_build_object('t','38 a repeated confirmation tells the office nothing new','pass', res->>'ref' = refo and n = 1);

  ho := sched_place_hold('initial-call', v + interval '1 day', 'o1');
  res := sched_reschedule(refo, 1, (ho->>'hold_id')::uuid, 'o1', 'm-o1');
  select count(*) into n from sched_office_notices where public_ref = refo and kind = 'moved';
  select detail into res2 from sched_office_notices where public_ref = refo and kind = 'moved';
  r := r || jsonb_build_object('t','39 a move tells the office the new time and the old one','pass',
    res->>'status' = 'moved' and n = 1 and (res2->>'starts_at')::timestamptz = v + interval '1 day'
    and (res2->>'prior_starts_at')::timestamptz = v);

  res := sched_cancel(refo, 2, 'c-o1');
  select count(*) into n from sched_office_notices where public_ref = refo and kind = 'cancelled';
  select count(*) into n2 from sched_office_notices;
  r := r || jsonb_build_object('t','40 a cancellation tells the office once','pass', res->>'status' = 'cancelled' and n = 1 and n2 = 3);

  res := sched_request_callback('Sam', '305 555 0199', 'uk', 'real-estate', 'cb-o1');
  res2 := sched_request_callback('Sam', '305 555 0199', 'uk', 'real-estate', 'cb-o1');
  select count(*) into n from sched_office_notices where kind = 'callback';
  select detail into jb from sched_office_notices where kind = 'callback';
  r := r || jsonb_build_object('t','41 a callback request tells the office once, even when repeated','pass',
    res->>'ref' = res2->>'ref' and n = 1 and jb->>'first_name' = 'Sam' and jb->>'phone' = '305 555 0199' and jb->>'language' = 'uk');

  jb := sched_claim_office_notices(20);
  res := sched_claim_office_notices(20);
  r := r || jsonb_build_object('t','42 each notice is handed to one sender at a time, oldest first','pass',
    jsonb_array_length(jb) = 4 and jsonb_array_length(res) = 0
    and jb->0->>'kind' = 'booked' and jb->1->>'kind' = 'moved' and jb->2->>'kind' = 'cancelled' and jb->3->>'kind' = 'callback'
    and jb->0->>'ref' = refo and (jb->0->>'attempt')::int = 1 and jb->3->>'phone' = '305 555 0199');

  jid := (jb->0->>'id')::uuid;
  res := sched_finish_office_notice(jid, true, null);
  res2 := sched_finish_office_notice(jid, false, 'late failure');
  select status into st from sched_office_notices where id = jid;
  r := r || jsonb_build_object('t','43 a sent notice stays sent','pass', res->>'status' = 'sent' and res2->>'status' = 'sent' and st = 'sent');

  jid2 := (jb->3->>'id')::uuid;
  res := sched_finish_office_notice(jid2, false, 'Email delivery failed with status 500');
  select (locked_until > now() + interval '1 minute' and locked_until <= now() + interval '2 minutes' and status = 'pending') into ok
    from sched_office_notices where id = jid2;
  for i in 2..5 loop
    update sched_office_notices set locked_until = null where id = jid2;
    perform sched_claim_office_notices(20);
    res2 := sched_finish_office_notice(jid2, false, 'Email delivery failed with status 500');
  end loop;
  select status into st from sched_office_notices where id = jid2;
  r := r || jsonb_build_object('t','44 a failed notice waits, is retried, and is marked failed after five attempts','pass',
    res->>'status' = 'retry' and ok and res2->>'status' = 'failed' and st = 'failed');

  ok := not has_function_privilege('anon', 'public.sched_claim_office_notices(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_finish_office_notice(uuid,boolean,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_claim_office_notices(integer)', 'execute')
    and has_function_privilege('service_role', 'public.sched_finish_office_notice(uuid,boolean,text)', 'execute')
    and not has_table_privilege('anon', 'public.sched_office_notices', 'select')
    and not has_table_privilege('authenticated', 'public.sched_office_notices', 'select')
    and (select relrowsecurity from pg_class where oid = 'public.sched_office_notices'::regclass);
  r := r || jsonb_build_object('t','45 only the service role can read or send office notices','pass', ok);

  -- ---- request limits (0006) -------------------------------------------------
  res := sched_rate_hit('test:a', 2, 600);
  res2 := sched_rate_hit('test:a', 2, 600);
  jb := sched_rate_hit('test:a', 2, 600);
  r := r || jsonb_build_object('t','46 a bucket allows its limit and refuses the next request','pass',
    (res->>'allowed')::boolean and (res2->>'allowed')::boolean and not (jb->>'allowed')::boolean and (jb->>'hits')::int = 3);

  res := sched_rate_hit('test:b', 2, 600);
  res2 := sched_rate_hit('', 2, 600);
  jb := sched_rate_hit('test:c', 0, 600);
  r := r || jsonb_build_object('t','47 buckets are separate, and a request that cannot be counted is refused','pass',
    (res->>'allowed')::boolean and not (res2->>'allowed')::boolean and not (jb->>'allowed')::boolean);

  ok := not has_function_privilege('anon', 'public.sched_rate_hit(text,integer,integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_rate_hit(text,integer,integer)', 'execute')
    and has_function_privilege('service_role', 'public.sched_rate_hit(text,integer,integer)', 'execute')
    and not has_table_privilege('anon', 'public.sched_rate', 'select')
    and (select relrowsecurity from pg_class where oid = 'public.sched_rate'::regclass);
  r := r || jsonb_build_object('t','48 only the service role can count requests','pass', ok);


  -- ---- the staff desk: what it reads, and the callback queue (0008) ------------
  hd := sched_place_hold('initial-call', u, 'd1');
  cd := sched_confirm((hd->>'hold_id')::uuid, 'd1', 'k-d1', contact, 'wills-trusts');
  refd := cd->>'ref';
  rid := hd->>'resource_id';
  jb := sched_desk_overview(30);
  select e into res from jsonb_array_elements(jb->'appointments') e where e->>'ref' = refd;
  res2 := sched_desk_overview(1);
  select count(*) into n from jsonb_array_elements(res2->'appointments') e where e->>'ref' = refd;
  select count(*) into n2 from jsonb_array_elements(jb->'resources') e where e->>'id' = 'test-att-1' and (e->>'active')::boolean;
  r := r || jsonb_build_object('t','49 the desk sees a booked call with who to phone, inside the days asked for','pass',
    res->>'status' = 'confirmed' and res->>'first_name' = 'Test' and res->>'last_name' = 'Visitor'
    and res->>'phone' = '(954) 555-0142' and res->>'email' = 'test@example.com' and res->>'language' = 'en'
    and res->>'topic' = 'wills-trusts' and (res->>'starts_at')::timestamptz = u and n = 0 and n2 = 1
    and (jb->>'office_failed')::int = 1 and res->>'resource_id' = rid);

  select public_ref into cbref from sched_callbacks where first_name = 'Sam';
  select e into res from jsonb_array_elements(jb->'callbacks') e where e->>'ref' = cbref;
  res2 := sched_desk_callback(cbref, 'take', 'staff@example.com');
  jb := sched_desk_overview(14);
  select e into hb from jsonb_array_elements(jb->'callbacks') e where e->>'ref' = cbref;
  r := r || jsonb_build_object('t','50 taking a callback puts a name on it','pass',
    res->>'status' = 'open' and res->>'owner' is null and res->>'phone' = '305 555 0199' and res->>'language' = 'uk'
    and (res2->>'ok')::boolean and res2->>'status' = 'assigned' and res2->>'owner' = 'staff@example.com'
    and hb->>'status' = 'assigned' and hb->>'owner' = 'staff@example.com');

  res := sched_desk_callback(cbref, 'done', 'other@example.com');
  res2 := sched_desk_callback(cbref, 'reopen', 'staff@example.com');
  select count(*) filter (where actor <> 'visitor'), count(*) filter (where actor = 'visitor') into n, n2
    from sched_audit where action like 'callback-%' and detail->>'ref' = cbref;
  r := r || jsonb_build_object('t','51 a callback can be finished and reopened, and every step is recorded','pass',
    res->>'status' = 'done' and res->>'owner' = 'staff@example.com'
    and res2->>'status' = 'open' and res2->>'owner' is null and n = 3 and n2 = 1);

  res := sched_desk_callback(cbref, 'take', '  ');
  res2 := sched_desk_callback('CB-0', 'take', 'staff@example.com');
  jb := sched_desk_callback(cbref, 'remove', 'staff@example.com');
  ok := not has_function_privilege('anon', 'public.sched_desk_overview(integer)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_desk_overview(integer)', 'execute')
    and not has_function_privilege('anon', 'public.sched_desk_callback(text,text,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_desk_callback(text,text,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_desk_overview(integer)', 'execute')
    and has_function_privilege('service_role', 'public.sched_desk_callback(text,text,text)', 'execute');
  r := r || jsonb_build_object('t','52 the desk refuses a nameless, unknown or made-up request, and only the service role can call it','pass',
    res->>'reason' = 'no-actor' and res2->>'reason' = 'not-found' and jb->>'reason' = 'invalid' and ok);

  -- ---- the staff desk: time off the calendar (0009) ---------------------------
  if to_regprocedure('public.sched_desk_block(text,timestamptz,timestamptz,text,text)') is null then
    r := r || jsonb_build_object('t','53-59 time off the calendar (0009) is not applied to this database: not run','pass', null);
  else
    res := sched_desk_block(rid, u - interval '1 hour', u + interval '1 hour', 'Court', 'staff@example.com');
    select count(*) into n from sched_allocations where kind = 'block' and resource_id = rid;
    r := r || jsonb_build_object('t','53 blocking time over a booked call is refused and names the call','pass',
      not (res->>'ok')::boolean and res->>'reason' = 'has-booking' and res->'refs' ? refd and n = 0);

    -- The rest stays on the booked call's own day, so no case depends on how far ahead a hold may be placed.
    res := sched_desk_block(rid, u + interval '2 hours', u + interval '4 hours', '  Court hearing  ', 'staff@example.com');
    bid := (res->>'id')::uuid;
    hb := sched_place_hold('initial-call', u + interval '2 hours', 'd2');
    jb := sched_desk_overview(30);
    select e into res2 from jsonb_array_elements(jb->'blocks') e where e->>'id' = bid::text;
    r := r || jsonb_build_object('t','54 blocked time is listed and that line is no longer offered','pass',
      (res->>'ok')::boolean and (hb->>'ok')::boolean and hb->>'resource_id' <> rid
      and res2->>'resource_id' = rid and res2->>'note' = 'Court hearing' and (res2->>'from')::timestamptz = u + interval '2 hours');

    hb := sched_place_hold('initial-call', u + interval '5 hours', 'd3');
    res := sched_desk_block(hb->>'resource_id', u + interval '5 hours', u + interval '6 hours', null, 'staff@example.com');
    r := r || jsonb_build_object('t','55 blocking time someone is in the middle of booking is refused','pass',
      (hb->>'ok')::boolean and not (res->>'ok')::boolean and res->>'reason' = 'held');

    res := sched_desk_block(rid, u + interval '7 hours', u + interval '7 hours', null, 'staff@example.com');
    res2 := sched_desk_block('no-such-line', u + interval '7 hours', u + interval '8 hours', null, 'staff@example.com');
    jb := sched_desk_block(rid, now() - interval '3 hours', now() - interval '1 hour', null, 'staff@example.com');
    r := r || jsonb_build_object('t','56 an empty, past or misaddressed block is refused','pass',
      res->>'reason' = 'invalid' and res2->>'reason' = 'not-found' and jb->>'reason' = 'invalid');

    res := sched_desk_unblock(bid, 'staff@example.com');
    res2 := sched_desk_unblock(bid, 'staff@example.com');
    select count(*) into n from sched_audit where action in ('blocked', 'unblocked') and detail->>'id' = bid::text;
    hb := sched_place_hold('initial-call', u + interval '3 hours', 'd4');
    r := r || jsonb_build_object('t','57 removing a block gives the time back, once, and both steps are recorded','pass',
      (res->>'ok')::boolean and res2->>'reason' = 'not-found' and n = 2 and (hb->>'ok')::boolean and hb->>'resource_id' = rid);

    d := (u at time zone 'America/New_York')::date;
    res := sched_desk_closure(d, '  Office closed  ', 'staff@example.com');
    select status into st from sched_appointments where public_ref = refd;
    jb := sched_desk_overview(30);
    select e into res2 from jsonb_array_elements(jb->'closures') e where e->>'date' = to_char(d, 'YYYY-MM-DD');
    r := r || jsonb_build_object('t','58 closing a date lists it, names the calls already booked on it and cancels none','pass',
      (res->>'ok')::boolean and res->'booked' ? refd and st = 'confirmed' and res2->>'reason' = 'Office closed');

    res := sched_desk_closure(d, null, 'staff@example.com', true);
    res2 := sched_desk_closure(d, null, 'staff@example.com', true);
    jb := sched_desk_closure((now() at time zone 'America/New_York')::date - 1, 'Yesterday', 'staff@example.com');
    ok := not has_function_privilege('anon', 'public.sched_desk_block(text,timestamptz,timestamptz,text,text)', 'execute')
      and not has_function_privilege('authenticated', 'public.sched_desk_unblock(uuid,text)', 'execute')
      and not has_function_privilege('anon', 'public.sched_desk_closure(date,text,text,boolean)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_block(text,timestamptz,timestamptz,text,text)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_unblock(uuid,text)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_closure(date,text,text,boolean)', 'execute');
    r := r || jsonb_build_object('t','59 a closed date can be reopened once, a past date cannot be closed, and only the service role can do either','pass',
      (res->>'ok')::boolean and res2->>'reason' = 'not-found' and jb->>'reason' = 'invalid' and ok);
  end if;

  -- ---- what became of a call, and the funnel (0011) ---------------------------
  if to_regprocedure('public.sched_desk_outcome(text,text,text)') is null then
    r := r || jsonb_build_object('t','60-66 call outcomes and the funnel (0011) are not applied to this database: not run','pass', null);
  else
    select count(*) into n from sched_booking_starts;
    res := sched_booking_started('contract-session-1', 'deed-review');
    res2 := sched_booking_started('contract-session-1', 'real-estate');   -- the same visit, another topic
    jb := sched_booking_started('contract-session-2', 'deed-review');
    select count(*) - n, count(*) filter (where session_hash like '%contract%') into n2, i from sched_booking_starts;
    r := r || jsonb_build_object('t','60 a start is counted once per visit, and the session is kept only as a hash','pass',
      (res->>'ok')::boolean and (res2->>'ok')::boolean and (jb->>'ok')::boolean and n2 = 2 and i = 0);

    res := sched_booking_started('contract-session-3', 'yachts');
    res2 := sched_booking_started('short', 'deed-review');
    select count(*) - n into n2 from sched_booking_starts;
    r := r || jsonb_build_object('t','61 a made-up topic or an empty session is not counted','pass',
      res->>'reason' = 'invalid' and res2->>'reason' = 'invalid' and n2 = 2);

    -- The desk's booked call is still ahead; the very first booking was cancelled in case 18.
    res := sched_desk_outcome(refd, 'held', 'staff@example.com');
    res2 := sched_desk_outcome(ref, 'held', 'staff@example.com');
    select count(*) into n from sched_audit where action like 'outcome-%' and detail->>'ref' in (refd, ref);
    r := r || jsonb_build_object('t','62 a call cannot be marked before its time, and a cancelled call has no outcome','pass',
      res->>'reason' = 'not-yet' and res2->>'reason' = 'cancelled' and n = 0);

    -- Put the booked call an hour into the past, as if its time had come.
    update sched_appointments set starts_at = now() - interval '1 hour' where public_ref = refd;
    res := sched_desk_outcome(refd, 'held', 'staff@example.com');
    res2 := sched_desk_outcome(refd, 'engaged', 'partner@example.com');
    select outcome, outcome_by into oc, ob from sched_appointments where public_ref = refd;
    select count(*) into n from sched_audit where action in ('outcome-held', 'outcome-engaged') and detail->>'ref' = refd;
    r := r || jsonb_build_object('t','63 a past call is marked held, then engaged, and each mark is recorded with who made it','pass',
      (res->>'ok')::boolean and res->>'outcome' = 'held' and res2->>'outcome' = 'engaged'
      and oc = 'engaged' and ob = 'partner@example.com' and n = 2);

    jb := sched_desk_past_calls(30);
    select e into cell from jsonb_array_elements(jb) e where e->>'ref' = refd;
    r := r || jsonb_build_object('t','64 the past-calls list shows the call and its mark, with no phone number or email','pass',
      cell->>'outcome' = 'engaged' and cell->>'first_name' = 'Test' and cell->>'outcome_by' = 'partner@example.com'
      and not (cell ? 'phone') and not (cell ? 'email'));

    -- Only the months are searched for a name, a number or a reference. The
    -- answer also carries the time it was made, and a time can hold any digits.
    ins := sched_desk_insights(1);
    select m->'topics' into cell from jsonb_array_elements(ins->'months') m where m->>'month' = mo;
    r := r || jsonb_build_object('t','65 the funnel counts this month by topic: a mark moves attended and engaged, started is never below confirmed, and it holds counts only','pass',
      (cell->'wills-trusts'->>'attended')::int >= 1 and (cell->'wills-trusts'->>'engaged')::int >= 1
      and (cell->'wills-trusts'->>'started')::int >= (cell->'wills-trusts'->>'confirmed')::int
      and (cell->'wills-trusts'->>'confirmed')::int >= (cell->'wills-trusts'->>'attended')::int
      and (cell->'deed-review'->>'started')::int >= 2
      and (ins->'months')::text not like '%Test%' and (ins->'months')::text not like '%555%' and (ins->'months')::text not like '%MM-%');

    res := sched_desk_outcome(refd, 'clear', 'staff@example.com');
    select (outcome is null and outcome_by is null and outcome_at is null) into ok from sched_appointments where public_ref = refd;
    res2 := sched_desk_outcome(refd, 'won', 'staff@example.com');
    jb := sched_desk_outcome(refd, 'held', '  ');
    hb := sched_desk_outcome('MM-0', 'held', 'staff@example.com');
    ok := ok
      and not has_function_privilege('anon', 'public.sched_booking_started(text,text)', 'execute')
      and not has_function_privilege('authenticated', 'public.sched_desk_past_calls(integer)', 'execute')
      and not has_function_privilege('anon', 'public.sched_desk_outcome(text,text,text)', 'execute')
      and not has_function_privilege('authenticated', 'public.sched_desk_insights(integer)', 'execute')
      and not has_table_privilege('anon', 'public.sched_booking_starts', 'select')
      and has_function_privilege('service_role', 'public.sched_booking_started(text,text)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_past_calls(integer)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_outcome(text,text,text)', 'execute')
      and has_function_privilege('service_role', 'public.sched_desk_insights(integer)', 'execute');
    r := r || jsonb_build_object('t','66 a mark can be cleared; a made-up, nameless or unknown one is refused; only the service role can call any of it','pass',
      (res->>'ok')::boolean and res->>'outcome' is null and res2->>'reason' = 'invalid'
      and jb->>'reason' = 'no-actor' and hb->>'reason' = 'not-found' and ok);
  end if;

  raise exception 'LEDGER_REPORT %', r::text;
end $$;
