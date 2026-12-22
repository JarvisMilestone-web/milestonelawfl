-- Milestone Scheduler · release one · the calendar for the first call
--
-- STATUS: applied to "milestonelaw-prod" on 2026-12-22.
--
-- Until now the calendar had a service and office hours but nobody to take a
-- call, so no time could ever be offered. This sets up the simplest calendar
-- that is safe to open with:
--
--   * One shared call line. The free 20-minute call is placed on it one at a
--     time, so two visitors can never be given the same time, whoever at the
--     firm ends up making the call. It is deliberately not tied to a named
--     attorney: the site does not promise a particular person, and the office
--     decides who rings. Add a second line later to take two calls at once.
--   * Monday to Friday, 9:00 to 5:00 Eastern (already in sched_office_hours,
--     from 0001), with the last call starting at 4:30.
--   * Closed on Christmas Day and New Year's Day. Other closures are the
--     office's to add, one row each, before the day comes inside the
--     three-week booking window.
--
-- This does not open online booking. Booking stays closed until the site's
-- delivery settings exist, including the office address that tells staff
-- about each call.
--
-- Safe to run twice: every row is skipped if it is already there.

insert into sched_resources (id, kind, display_name)
values ('call-line-1', 'attorney', 'Initial call line')
on conflict (id) do nothing;

insert into sched_service_resources (service_id, resource_id, priority)
values ('initial-call', 'call-line-1', 1)
on conflict do nothing;

insert into sched_closures (local_date, reason)
values ('2026-12-25', 'Christmas Day'),
       ('2027-01-01', 'New Year''s Day')
on conflict (local_date) do nothing;
