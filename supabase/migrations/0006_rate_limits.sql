-- Milestone Scheduler · release one · request limits
--
-- STATUS: applied to "milestonelaw-prod" on 2026-12-22. Cases 46-48 of
-- supabase/tests/ledger_contract.sql were run there on their own (the 45
-- earlier cases were run in full just before, against 0005).
--
-- The booking forms are public. Without a limit, one visitor (or a script)
-- could hold every open time, flood the office with callback requests, or use
-- the verification step to send code emails to a stranger's address.
--
-- This adds a counter the app consults before each write. It counts requests
-- per bucket in fixed windows, in the database, so the count is shared by
-- every server instance.
--
-- Rules
--   * A bucket names an action and who is asking, e.g. "verify:c:9f2c...".
--     The "who" part is a keyed hash made by the app. No address, phone
--     number or email is ever stored here.
--   * The function counts the request and says whether it is within the
--     limit. Counting and answering are one statement, so two requests at
--     the same moment cannot both slip under the limit.
--   * Old windows are swept out as it goes. Nothing here is kept longer than
--     two days.

create table sched_rate (
  bucket       text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (bucket, window_start)
);
create index sched_rate_window_idx on sched_rate (window_start);

alter table sched_rate enable row level security;
revoke all on sched_rate from anon, authenticated;

create or replace function sched_rate_hit(p_bucket text, p_limit integer, p_window_seconds integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_window integer := greatest(1, least(coalesce(p_window_seconds, 60), 86400));
  v_start  timestamptz := to_timestamp(floor(extract(epoch from now()) / v_window) * v_window);
  v_hits   integer;
begin
  if p_bucket is null or length(p_bucket) = 0 or p_limit is null or p_limit < 1 then
    return jsonb_build_object('allowed', false, 'hits', 0);
  end if;

  insert into sched_rate (bucket, window_start, hits)
  values (left(p_bucket, 160), v_start, 1)
  on conflict (bucket, window_start) do update set hits = sched_rate.hits + 1
  returning hits into v_hits;

  -- Sweep now and then, not on every request.
  if random() < 0.02 then
    delete from sched_rate where window_start < now() - interval '2 days';
  end if;

  return jsonb_build_object('allowed', v_hits <= p_limit, 'hits', v_hits);
end $$;

revoke all on function sched_rate_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function sched_rate_hit(text, integer, integer) to service_role;
