import { describe, expect, it } from "vitest";
import { addBusinessMinutes, candidateStarts, computeSlots } from "./availability";
import { INITIAL_CALL, OFFICE } from "./config";
import { CallbackStorageError, MemoryLedger } from "./ledger";
import {
  NonexistentLocalTimeError,
  addDaysToKey,
  dateKey,
  formatTime,
  localToUtc,
  localToUtcAll,
} from "./time";
import type { Contact, Interval, ServiceRule } from "./types";

const NY = "America/New_York";
const MIN = 60_000;
/** Office wall time in January 2027 (11 Jan is a Monday). */
const jan = (d: number, h: number, min = 0) => localToUtc(2027, 1, d, h, min, NY);

const NOW = jan(11, 8); // Monday 8:00 AM, before the office opens
const SLOT = jan(12, 10, 30); // Tuesday 10:30 AM
const ONE: ServiceRule = { ...INITIAL_CALL, resourceIds: ["attorney-1"] };
const alex: Contact = {
  firstName: "Alex",
  lastName: "Taylor",
  phone: "(954) 555-0142",
  email: "alex@example.com",
  language: "en",
  topic: "wills-trusts",
  smsConsent: false,
  verifiedChannel: "email",
};

const starts = async (ledger: MemoryLedger, now = NOW) =>
  (await ledger.availability(ONE.id, now)).map((s) => s.start);

async function book(ledger: MemoryLedger, start = SLOT, session = "s1", key = "k1") {
  const hold = await ledger.placeHold({ serviceId: ONE.id, start, sessionKey: session, now: NOW });
  if (!hold.ok) throw new Error(`hold failed: ${hold.reason}`);
  const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: session, contact: alex, idempotencyKey: key, now: NOW });
  if (done.status !== "confirmed") throw new Error(`confirm failed: ${done.status}`);
  return done;
}

describe("office time", () => {
  it("converts Eastern wall time to UTC in winter and summer", () => {
    expect(jan(12, 10, 30)).toBe(Date.UTC(2027, 0, 12, 15, 30));
    expect(localToUtc(2027, 7, 12, 10, 30, NY)).toBe(Date.UTC(2027, 6, 12, 14, 30));
  });

  it("shows 10:30 Eastern as 7:30 Pacific", () => {
    expect(formatTime(SLOT, "America/Los_Angeles")).toBe("7:30 AM");
    expect(formatTime(SLOT, NY)).toBe("10:30 AM");
  });

  it("rejects a wall time inside the spring-forward gap", () => {
    expect(() => localToUtc(2027, 3, 14, 2, 30, NY)).toThrow(NonexistentLocalTimeError);
  });

  it("returns both instants of a repeated fall-back hour", () => {
    const both = localToUtcAll(2027, 11, 7, 1, 30, NY);
    expect(both).toHaveLength(2);
    expect(both[1] - both[0]).toBe(60 * MIN);
  });

  it("does date arithmetic on local keys", () => {
    expect(dateKey(jan(12, 23, 30), NY)).toBe("2027-01-12");
    expect(addDaysToKey("2027-01-31", 1)).toBe("2027-02-01");
  });
});

describe("availability rules", () => {
  it("counts notice in office-open time", () => {
    expect(addBusinessMinutes(jan(11, 15), 240, OFFICE)).toBe(jan(12, 11));
    expect(addBusinessMinutes(jan(15, 16), 240, OFFICE)).toBe(jan(18, 12)); // Friday 4 PM to Monday noon
  });

  it("offers the grid inside office hours, after notice, within the horizon", () => {
    const all = candidateStarts(ONE, OFFICE, NOW);
    expect(all[0]).toBe(jan(11, 13)); // four business hours after a 9 AM opening
    const tuesday = all.filter((s) => dateKey(s, NY) === "2027-01-12");
    expect(tuesday).toHaveLength(16);
    expect(tuesday[0]).toBe(jan(12, 9));
    expect(tuesday[15]).toBe(jan(12, 16, 30));
    expect(all.some((s) => ["2027-01-16", "2027-01-17"].includes(dateKey(s, NY)))).toBe(false);
    expect(Math.max(...all)).toBeLessThanOrEqual(NOW + ONE.horizonDays * 86_400_000);
  });

  it("offers nothing on a closure", () => {
    const office = { ...OFFICE, closures: ["2027-01-12"] };
    expect(candidateStarts(ONE, office, NOW).some((s) => dateKey(s, NY) === "2027-01-12")).toBe(false);
  });

  it("treats the buffer as occupied and intervals as half-open", () => {
    const slotsWith = (busy: Interval) =>
      computeSlots({ service: ONE, office: OFFICE, nowMs: NOW, busy: new Map([["attorney-1", [busy]]]) }).map((s) => s.start);
    const exact = slotsWith({ start: jan(12, 10), end: jan(12, 10, 30) });
    expect(exact).not.toContain(jan(12, 10));
    expect(exact).toContain(jan(12, 9, 30)); // ends exactly as the busy time starts
    expect(exact).toContain(jan(12, 10, 30));
    const late = slotsWith({ start: jan(12, 10, 25), end: jan(12, 10, 45) });
    expect(late).not.toContain(jan(12, 10)); // the 10-minute buffer would collide
    expect(late).not.toContain(jan(12, 10, 30));
  });

  it("keeps a time open while any eligible attorney is free, and skips a paused one", () => {
    const busy = new Map([["attorney-1", [{ start: jan(12, 10), end: jan(12, 10, 30) }]]]);
    const slot = computeSlots({ service: INITIAL_CALL, office: OFFICE, nowMs: NOW, busy }).find((s) => s.start === jan(12, 10));
    expect(slot?.resourceIds).toEqual(["attorney-2"]);
    const paused = computeSlots({ service: INITIAL_CALL, office: OFFICE, nowMs: NOW, busy, paused: new Set(["attorney-2"]) });
    expect(paused.some((s) => s.start === jan(12, 10))).toBe(false);
  });
});

describe("reservation ledger", () => {
  it("confirms once under one reference and takes the time off the calendar", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const done = await book(ledger);
    expect(done.ref).toBe("MM-1042");
    expect(await starts(ledger)).not.toContain(SLOT);
    expect(ledger.pendingJobs(done.ref).map((j) => j.kind)).toEqual(["confirmation", "reminder-day-before", "reminder-same-day"]);
  });

  it("returns the same answer when a confirmation is replayed", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    const input = { holdId: hold.holdId, sessionKey: "s1", contact: alex, idempotencyKey: "same-key", now: NOW };
    const first = await ledger.confirm(input);
    const second = await ledger.confirm(input);
    expect(second).toEqual(first);
    expect(ledger.jobs.filter((j) => j.kind === "confirmation")).toHaveLength(1);
  });

  it("lets an expired hold lapse and returns the time", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    expect(await starts(ledger)).not.toContain(SLOT);
    const late = NOW + 6 * MIN;
    const result = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact: alex, idempotencyKey: "k", now: late });
    expect(result.status).toBe("expired");
    expect(await starts(ledger, late)).toContain(SLOT);
  });

  it("gives the last time to one of two visitors and offers the other alternatives", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const first = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    const second = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s2", now: NOW });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.reason).toBe("unavailable");
      expect(second.alternatives).toHaveLength(3);
      expect(second.alternatives.every((s) => s > SLOT)).toBe(true);
    }
  });

  it("assigns the second attorney when the first is taken", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    const first = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start: SLOT, sessionKey: "s1", now: NOW });
    const second = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start: SLOT, sessionKey: "s2", now: NOW });
    expect(first.ok && first.resourceId).toBe("attorney-1");
    expect(second.ok && second.resourceId).toBe("attorney-2");
  });

  it("keeps one hold per session", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    await ledger.placeHold({ serviceId: ONE.id, start: jan(12, 13, 30), sessionKey: "s1", now: NOW });
    const open = await starts(ledger);
    expect(open).toContain(SLOT);
    expect(open).not.toContain(jan(12, 13, 30));
  });

  it("refuses times that are off the grid or inside the notice period", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const offGrid = await ledger.placeHold({ serviceId: ONE.id, start: jan(12, 10, 45), sessionKey: "s1", now: NOW });
    const tooSoon = await ledger.placeHold({ serviceId: ONE.id, start: jan(11, 9), sessionKey: "s1", now: NOW });
    expect(offGrid).toMatchObject({ ok: false, reason: "invalid-slot" });
    expect(tooSoon).toMatchObject({ ok: false, reason: "invalid-slot" });
  });

  it("will not confirm an unverified contact or another session's hold", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    const unverified = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact: { ...alex, verifiedChannel: null }, idempotencyKey: "a", now: NOW });
    const stranger = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s9", contact: alex, idempotencyKey: "b", now: NOW });
    expect(unverified.status).toBe("unverified");
    expect(stranger.status).toBe("not-owner");
    expect(ledger.getAppointment("MM-1042")).toBeUndefined();
  });

  it("respects the buffer on a finer grid", async () => {
    const fine: ServiceRule = { ...ONE, stepMin: 15 };
    const ledger = new MemoryLedger(OFFICE, [fine]);
    await ledger.placeHold({ serviceId: fine.id, start: jan(12, 10), sessionKey: "s1", now: NOW });
    const overlapping = await ledger.placeHold({ serviceId: fine.id, start: jan(12, 10, 15), sessionKey: "s2", now: NOW });
    expect(overlapping).toMatchObject({ ok: false, reason: "unavailable" });
  });

  it("keeps the original booking when a move fails", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const booked = await book(ledger);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: jan(12, 13, 30), sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    const late = NOW + 6 * MIN;
    const moved = await ledger.reschedule({ ref: booked.ref, expectedVersion: 1, holdId: hold.holdId, sessionKey: "s1", idempotencyKey: "m1", now: late });
    expect(moved.status).toBe("expired");
    expect(ledger.getAppointment(booked.ref)).toMatchObject({ start: SLOT, version: 1, status: "confirmed" });
    expect(await starts(ledger, late)).not.toContain(SLOT);
  });

  it("moves a booking under the same reference and retires the old reminders", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const booked = await book(ledger);
    const before = ledger.pendingJobs(booked.ref).map((j) => j.id);
    const target = jan(14, 9);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: target, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    // While the move is in progress both times are protected.
    expect(await starts(ledger)).not.toContain(SLOT);
    const moved = await ledger.reschedule({ ref: booked.ref, expectedVersion: 1, holdId: hold.holdId, sessionKey: "s1", idempotencyKey: "m1", now: NOW });
    expect(moved).toMatchObject({ status: "moved", ref: booked.ref, version: 2, start: target });
    const open = await starts(ledger);
    expect(open).toContain(SLOT);
    expect(open).not.toContain(target);
    expect(ledger.jobs.filter((j) => before.includes(j.id)).every((j) => j.status === "cancelled")).toBe(true);
    expect(ledger.pendingJobs(booked.ref).length).toBeGreaterThan(0);
    expect(ledger.audit.at(-1)).toMatchObject({ action: "moved", prior: { start: SLOT, version: 1 } });
  });

  it("rejects a cancel that carries an out-of-date version", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const booked = await book(ledger);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: jan(14, 9), sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    await ledger.reschedule({ ref: booked.ref, expectedVersion: 1, holdId: hold.holdId, sessionKey: "s1", idempotencyKey: "m1", now: NOW });
    const stale = await ledger.cancel({ ref: booked.ref, expectedVersion: 1, idempotencyKey: "c1", now: NOW });
    expect(stale.status).toBe("stale");
    expect(ledger.getAppointment(booked.ref)?.status).toBe("confirmed");
  });

  it("cancels deliberately, releases the time and withdraws reminders", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const booked = await book(ledger);
    const input = { ref: booked.ref, expectedVersion: 1, idempotencyKey: "c1", now: NOW };
    const cancelled = await ledger.cancel(input);
    expect(cancelled).toMatchObject({ status: "cancelled", version: 2 });
    expect(await ledger.cancel(input)).toEqual(cancelled);
    expect(await starts(ledger)).toContain(SLOT);
    expect(ledger.pendingJobs(booked.ref).map((j) => j.kind)).toEqual(["cancellation"]);
  });

  it("sends the same-day reminder by text only with consent", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact: { ...alex, smsConsent: true }, idempotencyKey: "k", now: NOW });
    if (done.status !== "confirmed") throw new Error("confirm failed");
    expect(ledger.pendingJobs(done.ref).find((j) => j.kind === "reminder-same-day")?.channel).toBe("sms");
  });
});

describe("staff desk and outages", () => {
  it("blocks an open time but never a booked one", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const booked = await book(ledger);
    const open = ledger.block({ resourceId: "attorney-1", start: jan(12, 9), end: jan(12, 9, 30), actor: "staff:intake", reason: "court", now: NOW });
    expect(open.ok).toBe(true);
    expect(await starts(ledger)).not.toContain(jan(12, 9));
    const overBooking = ledger.block({ resourceId: "attorney-1", start: jan(12, 10), end: jan(12, 11), actor: "staff:intake", reason: "court", now: NOW });
    expect(overBooking).toEqual({ ok: false, reason: "has-booking", refs: [booked.ref] });
    if (open.ok) ledger.unblock(open.blockId, "staff:intake", NOW);
    expect(await starts(ledger)).toContain(jan(12, 9));
  });

  it("closes online times when the calendar goes stale and keeps the callback route", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    ledger.setSync("attorney-1", "stale", NOW);
    expect(await starts(ledger)).toEqual([]);
    expect(await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW })).toMatchObject({ ok: false, reason: "paused" });
    const callback = await ledger.requestCallback({ firstName: "Alex", phone: "(954) 555-0142", language: "uk", topic: "real-estate", idempotencyKey: "cb1", now: NOW });
    expect(callback.ref).toBe("CB-08");
    ledger.setSync("attorney-1", "ok", NOW);
    expect(await starts(ledger)).toContain(SLOT);
  });

  it("will not confirm on a calendar that went stale after the hold", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    const hold = await ledger.placeHold({ serviceId: ONE.id, start: SLOT, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    ledger.setSync("attorney-1", "stale", NOW);
    const result = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact: alex, idempotencyKey: "k", now: NOW });
    expect(result.status).toBe("paused");
    expect(ledger.getAppointment("MM-1042")).toBeUndefined();
  });

  it("never claims a callback was received when storage failed", async () => {
    const ledger = new MemoryLedger(OFFICE, [ONE]);
    ledger.failCallbackStorage = true;
    await expect(
      ledger.requestCallback({ firstName: "Alex", phone: "(954) 555-0142", language: "en", topic: "help-me-choose", idempotencyKey: "cb1", now: NOW }),
    ).rejects.toBeInstanceOf(CallbackStorageError);
    expect(ledger.callbacks).toHaveLength(0);
  });
});
