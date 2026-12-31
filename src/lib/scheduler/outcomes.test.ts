import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { postAppointment, postHold, postVerify } from "./api";
import type { Ctx } from "./api";
import { INITIAL_CALL, OFFICE } from "./config";
import { seedDemo } from "./demo-seed";
import { deskInsights, deskOutcome, deskPast } from "./desk";
import type { DeskDeps } from "./desk";
import { sessionValue } from "./desk-auth";
import type { DeskInsights, DeskPastCall } from "./desk-types";
import { MemoryLedger, OUTCOMES, TOPICS } from "./ledger";
import { getRuntime } from "./runtime";
import type { Runtime } from "./runtime";
import { SupabaseLedger } from "./supabase-ledger";
import { localToUtc } from "./time";
import type { Contact, Topic } from "./types";

/**
 * What became of a call, and the funnel built from it.
 *
 * The rules here are the ones migration 0011 gives the database: a start is
 * counted once per visit and holds nothing about the visitor; a call is
 * marked only after its time, only by staff, and every mark is recorded; the
 * funnel is counts and nothing else.
 */

const NY = "America/New_York";
const SECRET = "test-secret";
const STAFF = "intake@example.test";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Monday 11 January 2027, 9:00 at the office. */
const NOW = localToUtc(2027, 1, 11, 9, 0, NY);
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const SLOT2 = localToUtc(2027, 1, 13, 11, 0, NY);
/** After both calls. */
const LATER = localToUtc(2027, 1, 14, 9, 0, NY);

const contact = (topic: Topic = "wills-trusts", firstName = "Alex"): Contact => ({
  firstName,
  lastName: "Taylor",
  phone: "(954) 555-0142",
  email: "alex@example.com",
  language: "en",
  topic,
  smsConsent: false,
  verifiedChannel: "email",
});

const fresh = () => new MemoryLedger(OFFICE, [INITIAL_CALL]);

/** A browser session's key is 32 characters; a short name here is padded to that. */
const sessionOf = (name: string) => name.padEnd(32, "0");

async function book(ledger: MemoryLedger, start: number, name: string, topic: Topic = "wills-trusts", now = NOW) {
  const session = sessionOf(name);
  const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start, sessionKey: session, now });
  if (!hold.ok) throw new Error("hold failed");
  await ledger.bookingStarted({ sessionKey: session, topic, now });
  const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: session, contact: contact(topic), idempotencyKey: `k-${session}-${start}`, now });
  if (done.status !== "confirmed") throw new Error("confirm failed");
  return done.ref;
}

const monthOf = (insights: DeskInsights, month: string) => insights.months.find((m) => m.month === month);

describe("counting a booking that was started", () => {
  it("counts a visit once, whatever it does next", async () => {
    const ledger = fresh();
    const session = "a".repeat(32);
    await ledger.bookingStarted({ sessionKey: session, topic: "wills-trusts", now: NOW });
    // Another time, and even another topic, in the same visit is the same start.
    await ledger.bookingStarted({ sessionKey: session, topic: "wills-trusts", now: NOW + 5 * MINUTE });
    await ledger.bookingStarted({ sessionKey: session, topic: "real-estate", now: NOW + 9 * MINUTE });
    const january = monthOf(await ledger.deskInsights({ now: NOW }), "2027-01");
    expect(january?.counts["wills-trusts"]).toEqual([1, 0, 0, 0]);
    expect(january?.counts["real-estate"]).toEqual([0, 0, 0, 0]);
  });

  it("counts another visitor, and the same visitor on another day", async () => {
    const ledger = fresh();
    await ledger.bookingStarted({ sessionKey: "a".repeat(32), topic: "deed-review", now: NOW });
    await ledger.bookingStarted({ sessionKey: "b".repeat(32), topic: "deed-review", now: NOW });
    await ledger.bookingStarted({ sessionKey: "a".repeat(32), topic: "deed-review", now: NOW + DAY });
    expect(monthOf(await ledger.deskInsights({ now: NOW + DAY }), "2027-01")?.counts["deed-review"][0]).toBe(3);
  });

  it("ignores a made-up topic or an empty session", async () => {
    const ledger = fresh();
    await ledger.bookingStarted({ sessionKey: "a".repeat(32), topic: "yachts" as Topic, now: NOW });
    await ledger.bookingStarted({ sessionKey: "", topic: "wills-trusts", now: NOW });
    expect((await ledger.deskInsights({ now: NOW })).months).toEqual([]);
  });

  it("is counted when a new booking holds a time and says its topic, and not when a call is moved", async () => {
    const ledger = fresh();
    const runtime: Runtime = { mode: "demo", ledger, secret: SECRET, canDeliverEmail: false, canTellOffice: false };
    const ctx: Ctx = { runtime, sessionKey: "a".repeat(32), now: NOW };
    expect((await postHold(ctx, { start: SLOT, topic: "real-estate" })).status).toBe(200);
    // A move sends no topic; a made-up one is ignored. Neither is a new start.
    expect((await postHold({ ...ctx, sessionKey: "b".repeat(32) }, { start: SLOT2 })).status).toBe(200);
    expect((await postHold({ ...ctx, sessionKey: "c".repeat(32) }, { start: localToUtc(2027, 1, 13, 14, 0, NY), topic: "anything" })).status).toBe(200);
    const january = monthOf(await ledger.deskInsights({ now: NOW }), "2027-01");
    expect(TOPICS.map((t) => january?.counts[t][0])).toEqual([0, 1, 0, 0]);
  });

  it("never stops a visitor holding a time when the count cannot be kept", async () => {
    const ledger = fresh();
    ledger.failStartCount = true;
    const runtime: Runtime = { mode: "demo", ledger, secret: SECRET, canDeliverEmail: false, canTellOffice: false };
    const ctx: Ctx = { runtime, sessionKey: "a".repeat(32), now: NOW };
    const hold = await postHold(ctx, { start: SLOT, topic: "wills-trusts" });
    expect(hold.status).toBe(200);
    const verify = await postVerify(ctx, { email: "alex@example.com" });
    const done = await postAppointment(ctx, {
      firstName: "Alex",
      lastName: "Taylor",
      phone: "(954) 555-0142",
      email: "alex@example.com",
      language: "en",
      topic: "wills-trusts",
      understood: true,
      holdId: hold.body.holdId,
      challenge: verify.body.challenge,
      code: verify.body.demoCode,
      idempotencyKey: "book-1",
    });
    expect(done.body.status).toBe("confirmed");
    ledger.failStartCount = false;
    // The booking still counts as started: everyone who confirmed also started.
    expect(monthOf(await ledger.deskInsights({ now: NOW }), "2027-01")?.counts["wills-trusts"]).toEqual([1, 1, 0, 0]);
  });
});

describe("marking what became of a call", () => {
  it("cannot mark a call before its time", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    expect(await ledger.deskOutcome({ ref, outcome: "held", actor: STAFF, now: NOW })).toEqual({ ok: false, reason: "not-yet" });
    expect(await ledger.deskOutcome({ ref, outcome: "held", actor: STAFF, now: SLOT - 1 })).toEqual({ ok: false, reason: "not-yet" });
    expect(await ledger.deskPastCalls({ now: NOW })).toEqual([]);
    // From its start time on, it can be.
    expect(await ledger.deskOutcome({ ref, outcome: "missed", actor: STAFF, now: SLOT })).toEqual({ ok: true, outcome: "missed" });
  });

  it("marks a past call held, then engaged, and records who did each", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    expect(await ledger.deskOutcome({ ref, outcome: "held", actor: STAFF, now: LATER })).toEqual({ ok: true, outcome: "held" });
    expect(await ledger.deskOutcome({ ref, outcome: "engaged", actor: "partner@example.test", now: LATER + DAY })).toEqual({ ok: true, outcome: "engaged" });
    const [call] = await ledger.deskPastCalls({ now: LATER + DAY });
    expect(call).toMatchObject({ ref, outcome: "engaged", outcomeBy: "partner@example.test", outcomeAt: LATER + DAY, firstName: "Alex", topic: "wills-trusts" });
    const marks = ledger.audit.filter((a) => a.action.startsWith("outcome-"));
    expect(marks.map((a) => [a.action, a.actor, a.prior])).toEqual([
      ["outcome-held", STAFF, { outcome: null }],
      ["outcome-engaged", "partner@example.test", { outcome: "held" }],
    ]);
  });

  it("clears a mark made by mistake, and records that too", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    await ledger.deskOutcome({ ref, outcome: "missed", actor: STAFF, now: LATER });
    expect(await ledger.deskOutcome({ ref, outcome: "clear", actor: STAFF, now: LATER })).toEqual({ ok: true, outcome: null });
    const [call] = await ledger.deskPastCalls({ now: LATER });
    expect(call).toMatchObject({ outcome: null, outcomeBy: null, outcomeAt: null });
    expect(ledger.audit[ledger.audit.length - 1]).toMatchObject({ action: "outcome-clear", prior: { outcome: "missed" } });
  });

  it("gives a cancelled call no outcome, and refuses a nameless, unknown or made-up mark", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    const other = await book(ledger, SLOT2, "s2");
    await ledger.cancel({ ref: other, expectedVersion: 1, idempotencyKey: "c1", now: NOW });
    expect(await ledger.deskOutcome({ ref: other, outcome: "held", actor: STAFF, now: LATER })).toEqual({ ok: false, reason: "cancelled" });
    expect(await ledger.deskOutcome({ ref, outcome: "held", actor: "  ", now: LATER })).toEqual({ ok: false, reason: "invalid" });
    expect(await ledger.deskOutcome({ ref, outcome: "rescheduled" as "held", actor: STAFF, now: LATER })).toEqual({ ok: false, reason: "invalid" });
    expect(await ledger.deskOutcome({ ref: "MM-9", outcome: "held", actor: STAFF, now: LATER })).toEqual({ ok: false, reason: "not-found" });
    // None of that changed anything or left a record.
    expect(ledger.audit.filter((a) => a.action.startsWith("outcome-"))).toEqual([]);
    expect((await ledger.deskPastCalls({ now: LATER })).map((c) => [c.ref, c.outcome])).toEqual([[ref, null]]);
  });

  it("lists past calls newest first, for thirty days, with no phone number or email", async () => {
    const ledger = fresh();
    const first = await book(ledger, SLOT, "s1");
    const second = await book(ledger, SLOT2, "s2", "deed-review");
    const calls = await ledger.deskPastCalls({ now: LATER });
    expect(calls.map((c) => c.ref)).toEqual([second, first]);
    for (const call of calls) {
      expect(Object.keys(call).sort()).toEqual(["firstName", "lastName", "outcome", "outcomeAt", "outcomeBy", "ref", "start", "topic"]);
      expect(JSON.stringify(call)).not.toMatch(/555|@example/);
    }
    expect(await ledger.deskPastCalls({ now: LATER + 40 * DAY })).toEqual([]);
    expect((await ledger.deskPastCalls({ now: LATER + 40 * DAY, days: 90 })).length).toBe(2);
    expect(OUTCOMES).toEqual(["held", "missed", "engaged"]);
  });
});

describe("the funnel, from real bookings", () => {
  it("counts a month from a start to an engagement, by topic", async () => {
    const ledger = fresh();
    const a = await book(ledger, SLOT, "s1", "wills-trusts");
    const b = await book(ledger, SLOT2, "s2", "wills-trusts");
    const c = await book(ledger, localToUtc(2027, 1, 13, 14, 0, NY), "s3", "real-estate");
    await ledger.bookingStarted({ sessionKey: "d".repeat(32), topic: "wills-trusts", now: NOW });
    await ledger.deskOutcome({ ref: a, outcome: "engaged", actor: STAFF, now: LATER });
    await ledger.deskOutcome({ ref: b, outcome: "missed", actor: STAFF, now: LATER });
    await ledger.deskOutcome({ ref: c, outcome: "held", actor: STAFF, now: LATER });
    const insights = await ledger.deskInsights({ now: LATER });
    expect(insights.months.map((m) => m.month)).toEqual(["2027-01"]);
    const january = insights.months[0];
    // Started, confirmed, attended, engaged. "Engaged" is also "attended".
    expect(january.counts["wills-trusts"]).toEqual([3, 2, 1, 1]);
    expect(january.counts["real-estate"]).toEqual([1, 1, 1, 0]);
    expect(january.counts["deed-review"]).toEqual([0, 0, 0, 0]);
    expect(january.pending).toEqual({ "wills-trusts": 0, "real-estate": 0, "deed-review": 0, "help-me-choose": 0 });
    expect(january.unmarked).toBe(0);
  });

  it("keeps a call that is still ahead, or not yet marked, out of both kept and missed", async () => {
    const ledger = fresh();
    await book(ledger, SLOT, "s1");
    await book(ledger, localToUtc(2027, 1, 20, 10, 0, NY), "s2");
    // Tuesday's call has passed and nobody has marked it; next week's is still ahead.
    const january = monthOf(await ledger.deskInsights({ now: LATER }), "2027-01");
    expect(january?.counts["wills-trusts"]).toEqual([2, 2, 0, 0]);
    expect(january?.pending["wills-trusts"]).toBe(2);
    expect(january?.unmarked).toBe(1);
  });

  it("counts a cancelled booking as confirmed and not attended, and never as waiting", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    await ledger.cancel({ ref, expectedVersion: 1, idempotencyKey: "c1", now: NOW + HOUR });
    const january = monthOf(await ledger.deskInsights({ now: LATER }), "2027-01");
    expect(january?.counts["wills-trusts"]).toEqual([1, 1, 0, 0]);
    expect(january?.pending["wills-trusts"]).toBe(0);
    expect(january?.unmarked).toBe(0);
  });

  it("puts a booking in the office month it was made in, whenever the call falls", async () => {
    const ledger = fresh();
    // Booked late on Friday 29 January, office time, for a call on Tuesday 2 February.
    const made = localToUtc(2027, 1, 29, 16, 0, NY);
    const ref = ledger.addPastCall({ start: localToUtc(2027, 2, 2, 10, 0, NY), createdAt: made, contact: contact("deed-review") });
    const after = localToUtc(2027, 2, 3, 9, 0, NY);
    await ledger.deskOutcome({ ref, outcome: "held", actor: STAFF, now: after });
    const insights = await ledger.deskInsights({ now: after });
    expect(insights.months.map((m) => m.month)).toEqual(["2027-01"]);
    expect(insights.months[0].counts["deed-review"]).toEqual([1, 1, 1, 0]);
    // Eleven at night in New York on the 31st is already February in UTC: it is still a January booking.
    const lateNight = localToUtc(2027, 1, 31, 23, 0, NY);
    ledger.addPastCall({ start: localToUtc(2027, 2, 2, 11, 0, NY), createdAt: lateNight, contact: contact("deed-review") });
    expect(monthOf(await ledger.deskInsights({ now: after }), "2027-01")?.counts["deed-review"][1]).toBe(2);
  });

  it("looks back six months unless asked, newest month first, and leaves out an empty month", async () => {
    const ledger = fresh();
    const now = localToUtc(2027, 6, 15, 9, 0, NY);
    for (const [y, m] of [[2026, 11], [2026, 12], [2027, 1], [2027, 3], [2027, 6]] as const) {
      ledger.addPastCall({ start: localToUtc(y, m, 10, 10, 0, NY), createdAt: localToUtc(y, m, 5, 10, 0, NY), contact: contact(), outcome: "held" });
    }
    expect((await ledger.deskInsights({ now })).months.map((m) => m.month)).toEqual(["2027-06", "2027-03", "2027-01"]);
    expect((await ledger.deskInsights({ now, months: 8 })).months.map((m) => m.month)).toEqual(["2027-06", "2027-03", "2027-01", "2026-12", "2026-11"]);
    expect((await ledger.deskInsights({ now, months: 1 })).months.map((m) => m.month)).toEqual(["2027-06"]);
  });

  it("holds counts and nothing else", async () => {
    const ledger = fresh();
    const ref = await book(ledger, SLOT, "s1");
    await ledger.deskOutcome({ ref, outcome: "held", actor: STAFF, now: LATER });
    const text = JSON.stringify(await ledger.deskInsights({ now: LATER }));
    expect(text).not.toMatch(/Alex|Taylor|555|@|MM-|intake/);
  });
});

describe("the desk's handlers for outcomes and the funnel", () => {
  function setup() {
    const ledger = fresh();
    const runtime: Runtime = { mode: "database", ledger, secret: SECRET, canDeliverEmail: true, canTellOffice: true };
    const deps: DeskDeps = {
      runtime,
      env: { SCHEDULER_OFFICE_EMAIL: STAFF },
      now: LATER,
      nonce: "a".repeat(32),
      session: undefined,
      mailer: { async send() { return { id: "1" }; } },
      publicUrl: "https://example.test",
      newNonce: () => "b".repeat(32),
    };
    return { ledger, deps, staff: { ...deps, session: sessionValue(SECRET, STAFF, LATER) } };
  }

  it("serves none of it to anyone who is not signed-in staff", async () => {
    const { ledger, deps } = setup();
    const ref = await book(ledger, SLOT, "s1");
    expect((await deskPast(deps)).status).toBe(401);
    expect((await deskInsights(deps)).status).toBe(401);
    expect((await deskOutcome(deps, { ref, outcome: "held" })).status).toBe(401);
    // A session for an address that is no longer on the staff list is no session.
    const gone = { ...deps, session: sessionValue(SECRET, "former@example.test", LATER) };
    expect((await deskInsights(gone)).status).toBe(401);
    expect((await deskOutcome(gone, { ref, outcome: "held" })).status).toBe(401);
    expect(ledger.audit.filter((a) => a.action.startsWith("outcome-"))).toEqual([]);
  });

  it("marks a call for signed-in staff under their own address, and the funnel follows", async () => {
    const { ledger, staff } = setup();
    const ref = await book(ledger, SLOT, "s1", "real-estate");
    const past = await deskPast(staff);
    expect(past.status).toBe(200);
    expect((past.body.calls as DeskPastCall[]).map((c) => [c.ref, c.outcome])).toEqual([[ref, null]]);
    expect(await deskOutcome(staff, { ref, outcome: "held" })).toEqual({ status: 200, body: { ok: true, outcome: "held" } });
    expect(ledger.audit[ledger.audit.length - 1]).toMatchObject({ actor: STAFF, action: "outcome-held", ref });
    const insights = await deskInsights(staff);
    expect(insights.status).toBe(200);
    expect((insights.body as unknown as DeskInsights).months[0].counts["real-estate"]).toEqual([1, 1, 1, 0]);
  });

  it("checks what it is asked before it reaches the ledger", async () => {
    const { ledger, staff } = setup();
    const ref = await book(ledger, SLOT, "s1");
    expect(await deskOutcome(staff, { ref: "CB-08", outcome: "held" })).toMatchObject({ status: 400, body: { field: "ref" } });
    expect(await deskOutcome(staff, { ref: "MM-1042; drop", outcome: "held" })).toMatchObject({ status: 400, body: { field: "ref" } });
    expect(await deskOutcome(staff, { ref, outcome: "won" })).toMatchObject({ status: 400, body: { field: "outcome" } });
    expect(await deskOutcome(staff, { ref: "MM-9", outcome: "held" })).toMatchObject({ status: 404 });
    // A call still ahead is an answer the desk shows, not a fault.
    const ahead = await book(ledger, localToUtc(2027, 1, 20, 10, 0, NY), "s2");
    expect(await deskOutcome(staff, { ref: ahead, outcome: "held" })).toMatchObject({ status: 409, body: { error: "not-yet" } });
  });
});

describe("the database adapter for outcomes and the funnel", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stub(answers: Record<string, unknown>, status = 200) {
    const sent: Array<{ fn: string; body: Record<string, unknown> }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: { body: string }) => {
        const fn = url.split("/rpc/")[1];
        sent.push({ fn, body: JSON.parse(init.body) as Record<string, unknown> });
        return new Response(JSON.stringify(answers[fn] ?? null), { status });
      }),
    );
    return sent;
  }
  const db = () => new SupabaseLedger("https://db.example.test", "service-key");

  it("sends a start as a session and a topic, and leaves the day to the database clock", async () => {
    const sent = stub({ sched_booking_started: { ok: true } });
    await db().bookingStarted({ sessionKey: "a".repeat(32), topic: "deed-review", now: NOW });
    expect(sent).toEqual([{ fn: "sched_booking_started", body: { p_session: "a".repeat(32), p_topic: "deed-review" } }]);
  });

  it("fails loudly when the database cannot count a start, so the caller can carry on without it", async () => {
    stub({}, 404);
    await expect(db().bookingStarted({ sessionKey: "a".repeat(32), topic: "deed-review", now: NOW })).rejects.toThrow();
  });

  it("reads past calls as the database returns them", async () => {
    const sent = stub({
      sched_desk_past_calls: [
        { ref: "MM-1042", starts_at: "2027-01-12T15:30:00+00:00", topic: "wills-trusts", first_name: "Alex", last_name: "Taylor", outcome: "held", outcome_by: STAFF, outcome_at: "2027-01-12T18:00:00+00:00" },
        { ref: "MM-1043", starts_at: "2027-01-13T16:00:00+00:00", topic: "deed-review", first_name: "Robin", last_name: "Sample", outcome: null, outcome_by: null, outcome_at: null },
        { ref: "MM-1044", starts_at: "2027-01-13T17:00:00+00:00", topic: "deed-review", first_name: "Casey", last_name: "Sample", outcome: "something-else", outcome_by: null, outcome_at: null },
      ],
    });
    const calls = await db().deskPastCalls({ now: LATER });
    expect(sent[0]).toEqual({ fn: "sched_desk_past_calls", body: { p_days: 30 } });
    expect(calls[0]).toEqual({ ref: "MM-1042", start: Date.parse("2027-01-12T15:30:00Z"), topic: "wills-trusts", firstName: "Alex", lastName: "Taylor", outcome: "held", outcomeBy: STAFF, outcomeAt: Date.parse("2027-01-12T18:00:00Z") });
    expect(calls[1]).toMatchObject({ outcome: null, outcomeBy: null, outcomeAt: null });
    // A value the app does not know is shown as unmarked, never passed through.
    expect(calls[2].outcome).toBeNull();
  });

  it("sends a mark with the member of staff who made it, and reads each answer", async () => {
    const sent = stub({ sched_desk_outcome: { ok: true, outcome: "engaged" } });
    expect(await db().deskOutcome({ ref: "MM-1042", outcome: "engaged", actor: STAFF, now: LATER })).toEqual({ ok: true, outcome: "engaged" });
    expect(sent[0]).toEqual({ fn: "sched_desk_outcome", body: { p_ref: "MM-1042", p_outcome: "engaged", p_actor: STAFF } });
    stub({ sched_desk_outcome: { ok: true, outcome: null } });
    expect(await db().deskOutcome({ ref: "MM-1042", outcome: "clear", actor: STAFF, now: LATER })).toEqual({ ok: true, outcome: null });
    for (const [reason, read] of [["not-yet", "not-yet"], ["cancelled", "cancelled"], ["not-found", "not-found"], ["no-actor", "invalid"], ["invalid", "invalid"]] as const) {
      stub({ sched_desk_outcome: { ok: false, reason } });
      expect(await db().deskOutcome({ ref: "MM-1042", outcome: "held", actor: STAFF, now: LATER })).toEqual({ ok: false, reason: read });
    }
  });

  it("reads the funnel into one row of counts for every topic", async () => {
    const sent = stub({
      sched_desk_insights: {
        now: "2027-02-03T14:00:00+00:00",
        months: [
          { month: "2027-02", unmarked: 2, topics: { "wills-trusts": { started: 5, confirmed: 3, attended: 1, engaged: 0, pending: 2 } } },
          { month: "2027-01", unmarked: 0, topics: { "wills-trusts": { started: 30, confirmed: 18, attended: 13, engaged: 5, pending: 0 }, "real-estate": { started: 9, confirmed: 6, attended: 4, engaged: 1, pending: 0 }, yachts: { started: 99 } } },
          { month: "not-a-month", unmarked: 0, topics: {} },
        ],
      },
    });
    const insights = await db().deskInsights({ now: LATER });
    expect(sent[0]).toEqual({ fn: "sched_desk_insights", body: { p_months: 6 } });
    expect(insights.now).toBe(Date.parse("2027-02-03T14:00:00Z"));
    expect(insights.months.map((m) => m.month)).toEqual(["2027-02", "2027-01"]);
    expect(insights.months[0]).toEqual({
      month: "2027-02",
      counts: { "wills-trusts": [5, 3, 1, 0], "real-estate": [0, 0, 0, 0], "deed-review": [0, 0, 0, 0], "help-me-choose": [0, 0, 0, 0] },
      pending: { "wills-trusts": 2, "real-estate": 0, "deed-review": 0, "help-me-choose": 0 },
      unmarked: 2,
    });
    // A topic the app does not know is not counted anywhere.
    expect(JSON.stringify(insights)).not.toContain("99");
    expect(insights.months[1].counts["real-estate"]).toEqual([9, 6, 4, 1]);
  });
});

describe("the demonstration's made-up calls", () => {
  it("fills a fresh ledger with past calls, some of them waiting to be marked", async () => {
    const ledger = fresh();
    const added = seedDemo(ledger, NOW);
    expect(added).toBe(36);
    const calls = await ledger.deskPastCalls({ now: NOW, days: 90 });
    expect(calls).toHaveLength(36);
    expect(calls.every((c) => c.start < NOW)).toBe(true);
    expect((await ledger.deskPastCalls({ now: NOW })).filter((c) => c.outcome === null)).toHaveLength(3);
    const insights = await ledger.deskInsights({ now: NOW });
    expect(insights.months.length).toBeGreaterThanOrEqual(3);
    for (const month of insights.months) {
      for (const t of TOPICS) {
        const [started, confirmed, attended, engaged] = month.counts[t];
        expect(started).toBeGreaterThanOrEqual(confirmed);
        expect(confirmed).toBeGreaterThanOrEqual(attended);
        expect(attended).toBeGreaterThanOrEqual(engaged);
      }
    }
    const total = (i: number) => insights.months.reduce((sum, m) => sum + TOPICS.reduce((s, t) => s + m.counts[t][i], 0), 0);
    expect([total(0), total(1), total(2), total(3)]).toEqual([61, 36, 26, 6]);
  });

  it("uses only invented people", () => {
    const source = readFileSync("src/lib/scheduler/demo-seed.ts", "utf8");
    expect(source).toContain("@example.com");
    expect(source).toContain("(954) 555-01");
    expect(source).not.toMatch(/Milestone|Muroff|Tyshchenko/);
  });

  it("is used only by the in-memory demonstration, and only when asked for", () => {
    const store = globalThis as unknown as { __msDemoLedger?: MemoryLedger };
    const before = store.__msDemoLedger;
    try {
      // The real ledger: the setting is ignored and nothing in memory is created.
      delete store.__msDemoLedger;
      const real = getRuntime({ SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "k", SCHEDULER_SECRET: "s", SCHEDULER_DEMO_SEED: "1", NODE_ENV: "production" });
      expect(real.mode).toBe("database");
      expect(store.__msDemoLedger).toBeUndefined();
      // A production build with no database is closed, seed or no seed.
      expect(getRuntime({ NODE_ENV: "production", SCHEDULER_DEMO_SEED: "1" }).mode).toBe("closed");
      expect(store.__msDemoLedger).toBeUndefined();
      // The demonstration, not asked: empty.
      expect(getRuntime({ NODE_ENV: "development" }).mode).toBe("demo");
      expect(store.__msDemoLedger).toBeDefined();
      delete store.__msDemoLedger;
      // The demonstration, asked: seeded.
      getRuntime({ NODE_ENV: "development", SCHEDULER_DEMO_SEED: "1" });
      expect(store.__msDemoLedger).toBeDefined();
    } finally {
      if (before) store.__msDemoLedger = before;
      else delete store.__msDemoLedger;
    }
  });
});

describe("migration 0011, as written", () => {
  const sql = readFileSync("supabase/migrations/0011_call_outcomes_and_funnel.sql", "utf8");
  const functions = ["sched_booking_started(text, text)", "sched_desk_past_calls(integer)", "sched_desk_outcome(text, text, text)", "sched_desk_insights(integer)"];

  it("lets only the service role call each function", () => {
    for (const fn of functions) {
      expect(sql, fn).toContain(`revoke all on function ${fn} from public, anon, authenticated;`);
      expect(sql, fn).toContain(`grant execute on function ${fn} to service_role;`);
    }
    expect((sql.match(/create or replace function/g) ?? []).length).toBe(functions.length);
    expect((sql.match(/security definer set search_path = public, pg_temp/g) ?? []).length).toBe(functions.length);
  });

  it("closes the new table to the browser roles, and stores a hash of the session, never the session", () => {
    expect(sql).toContain("alter table sched_booking_starts enable row level security;");
    expect(sql).toContain("revoke all on sched_booking_starts from anon, authenticated;");
    expect(sql).toContain("encode(sha256(convert_to(p_session, 'UTF8')), 'hex')");
    expect(sql).not.toMatch(/create policy/i);
  });

  it("names the same topics and outcomes as the app, and removes nothing", () => {
    for (const t of TOPICS) expect(sql).toContain(`'${t}'`);
    expect(sql).toContain(`check (outcome in (${OUTCOMES.map((o) => `'${o}'`).join(", ")}))`);
    // Adding only: no row, column, table or function is taken away.
    expect(sql).not.toMatch(/\b(delete\s+from|drop\s+(table|column|function)|truncate)\b/i);
  });

  it("is covered by the database contract file, which ends as a block must", () => {
    const contract = readFileSync("supabase/tests/ledger_contract.sql", "utf8");
    expect(contract.trimEnd().endsWith("end $$;")).toBe(true);
    for (const fn of ["sched_booking_started", "sched_desk_past_calls", "sched_desk_outcome", "sched_desk_insights"]) expect(contract, fn).toContain(fn);
  });
});
