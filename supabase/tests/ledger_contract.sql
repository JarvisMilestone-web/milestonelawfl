-- Reservation ledger contract test.
--
-- Run against a database that has the scheduler migrations applied. The block
-- creates two test attorneys, exercises every operation, then RAISES its report
-- on purpose so that everything it did is rolled back. A result that starts
-- with "LEDGER_REPORT" and shows "pass": true on all 25 lines is a pass.
--
-- The two sequences still advance by one each (sequences do not roll back).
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
  contact jsonb := '{"first_name":"Test","last_name":"Visitor","phone":"(954) 555-0142","email":"test@example.com","language":"en","sms_consent":false,"verified_channel":"email"}';
begin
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
  res := sched_request_callback('Test', '(954) 555-0142', 'es', 'real-estate', 'cb1');
  r := r || jsonb_build_object('t','23 callback still works and gets its own reference','pass', res->>'ref' like 'CB-%', 'ref', res->>'ref');

  ok := not has_table_privilege('anon', 'public.sched_appointments', 'select')
    and not has_table_privilege('authenticated', 'public.sched_contacts', 'select')
    and not has_function_privilege('anon', 'public.sched_place_hold(text,timestamptz,text)', 'execute')
    and not has_function_privilege('authenticated', 'public.sched_confirm(uuid,text,text,jsonb,text)', 'execute')
    and has_function_privilege('service_role', 'public.sched_place_hold(text,timestamptz,text)', 'execute');
  r := r || jsonb_build_object('t','24 browser roles have no access; service role does','pass', ok);
  select bool_and(rowsecurity), count(*) into ok, n from pg_tables where schemaname = 'public' and tablename like 'sched\_%' escape '\';
  r := r || jsonb_build_object('t','25 row level security on every table','pass', ok, 'tables', n);

  raise exception 'LEDGER_REPORT %', r::text;
end $$;
