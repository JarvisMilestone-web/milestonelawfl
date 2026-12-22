import { describe, expect, it } from "vitest";
import { getAvailability, postAppointment, postCallback, postCancel, postChange, postHold, postManage, postVerify } from "./api";
import type { Ctx } from "./api";
import { INITIAL_CALL, OFFICE } from "./config";
import { MemoryLedger } from "./ledger";
import type { Runtime } from "./runtime";
import { localToUtc } from "./time";
import { signManage } from "./tokens";

const NY = "America/New_York";
const NOW = localToUtc(2027, 1, 11, 8, 0, NY);
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const LATER = localToUtc(2027, 1, 14, 9, 0, NY);

function demo(overrides: Partial<Runtime> = {}): Ctx & { ledger: MemoryLedger } {
  const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
  const runtime: Runtime = { mode: "demo", ledger, secret: "test-secret", canDeliverEmail: false, canTellOffice: false, ...overrides };
  return { runtime, sessionKey: "a".repeat(32), now: NOW, ledger };
}

const person = {
  firstName: "Alex",
  lastName: "Taylor",
  phone: "(954) 555-0142",
  email: "alex@example.com",
  language: "en",
  topic: "wills-trusts",
  smsConsent: false,
  understood: true,
};

async function holdAndCode(ctx: Ctx, start = SLOT) {
  const hold = await postHold(ctx, { start });
  const verify = await postVerify(ctx, { email: person.email });
  return { holdId: hold.body.holdId as string, challenge: verify.body.challenge as string, code: verify.body.demoCode as string };
}

async function bookVia(ctx: Ctx) {
  const { holdId, challenge, code } = await holdAndCode(ctx);
  const done = await postAppointment(ctx, { ...person, holdId, challenge, code, idempotencyKey: "book-1" });
  return done.body as { status: string; ref: string; version: number; start: number; manageToken: string };
}

describe("booking API", () => {
  it("lists open times by office date and reveals nothing else", async () => {
    const ctx = demo();
    const { status, body } = await getAvailability(ctx);
    expect(status).toBe(200);
    expect(body).toMatchObject({ mode: "demo", canBook: true, timeZone: NY, durationMin: 20 });
    const days = body.days as Array<{ key: string; slots: number[] }>;
    expect(days[0].key).toBe("2027-01-11");
    expect(days.find((d) => d.key === "2027-01-12")?.slots).toContain(SLOT);
    expect(JSON.stringify(body)).not.toContain("attorney");
  });

  it("books a call: hold, verify, confirm", async () => {
    const ctx = demo();
    const booked = await bookVia(ctx);
    expect(booked).toMatchObject({ status: "confirmed", ref: "MM-1042", version: 1, start: SLOT });
    expect(booked.manageToken).toMatch(/^\d+\./);
    const days = (await getAvailability(ctx)).body.days as Array<{ key: string; slots: number[] }>;
    // Two attorneys take calls, so the time stays open until both are booked.
    expect(days.find((d) => d.key === "2027-01-12")?.slots).toContain(SLOT);
  });

  it("rejects a wrong code, another address, or another session", async () => {
    const ctx = demo();
    const { holdId, challenge, code } = await holdAndCode(ctx);
    const base = { ...person, holdId, challenge, idempotencyKey: "k" };
    expect((await postAppointment(ctx, { ...base, code: "ZZZZZZ" })).body.error).toBe("bad-code");
    expect((await postAppointment(ctx, { ...base, code, email: "other@example.com" })).body.error).toBe("bad-code");
    expect((await postAppointment({ ...ctx, sessionKey: "b".repeat(32) }, { ...base, code })).body.error).toBe("bad-code");
    expect(ctx.ledger.getAppointment("MM-1042")).toBeUndefined();
  });

  it("requires the no-representation acknowledgement and valid contact details", async () => {
    const ctx = demo();
    const { holdId, challenge, code } = await holdAndCode(ctx);
    const base = { ...person, holdId, challenge, code, idempotencyKey: "k" };
    expect(await postAppointment(ctx, { ...base, understood: false })).toMatchObject({ status: 400, body: { field: "understood" } });
    expect(await postAppointment(ctx, { ...base, phone: "123" })).toMatchObject({ status: 400, body: { field: "phone" } });
    expect(await postAppointment(ctx, { ...base, topic: "my whole case story" })).toMatchObject({ status: 400, body: { field: "topic" } });
  });

  it("reports an expired hold without booking", async () => {
    const ctx = demo();
    const { holdId, challenge, code } = await holdAndCode(ctx);
    const late = { ...ctx, now: NOW + 6 * 60_000 };
    const result = await postAppointment(late, { ...person, holdId, challenge, code, idempotencyKey: "k" });
    expect(result).toMatchObject({ status: 409, body: { status: "expired" } });
  });

  it("moves a booking only with its manage token", async () => {
    const ctx = demo();
    const booked = await bookVia(ctx);
    const hold = await postHold(ctx, { start: LATER });
    const request = { ref: booked.ref, version: 1, holdId: hold.body.holdId, idempotencyKey: "m1" };
    expect((await postChange(ctx, { ...request, manageToken: "1.forged" })).status).toBe(403);
    const moved = await postChange(ctx, { ...request, manageToken: booked.manageToken });
    expect(moved).toMatchObject({ status: 200, body: { status: "moved", ref: booked.ref, version: 2, start: LATER } });
  });

  it("cancels with the current version and refuses a stale one", async () => {
    const ctx = demo();
    const booked = await bookVia(ctx);
    const request = { ref: booked.ref, manageToken: booked.manageToken };
    expect(await postCancel(ctx, { ...request, version: 7, idempotencyKey: "c0" })).toMatchObject({ status: 409, body: { status: "stale" } });
    expect(await postCancel(ctx, { ...request, version: 1, idempotencyKey: "c1" })).toMatchObject({ status: 200, body: { status: "cancelled" } });
  });

  it("stays closed without a database, or with one but no way to verify a visitor", async () => {
    const off = demo({ mode: "closed", ledger: null });
    expect((await getAvailability(off)).body).toMatchObject({ canBook: false, days: [] });
    expect((await postHold(off, { start: SLOT })).status).toBe(503);
    const noEmail = demo({ mode: "database", canDeliverEmail: false });
    expect((await getAvailability(noEmail)).body).toMatchObject({ canBook: false, days: [] });
    expect((await postHold(noEmail, { start: SLOT })).status).toBe(503);
  });

  it("opens booking and callbacks only when the office will be told", async () => {
    const callback = { firstName: "Alex", phone: "(954) 555-0142", language: "en", topic: "real-estate", idempotencyKey: "cb-office" };
    // A database and working email, but no office address: nobody at the firm would hear about it.
    const unheard = demo({ mode: "database", canDeliverEmail: true, canTellOffice: false });
    expect((await getAvailability(unheard)).body).toMatchObject({ canBook: false, callbacks: false, days: [] });
    expect((await postHold(unheard, { start: SLOT })).status).toBe(503);
    expect((await postCallback(unheard, callback)).status).toBe(503);
    expect(unheard.ledger.callbacks).toHaveLength(0);
    // With the office address set, both open.
    const heard = demo({ mode: "database", canDeliverEmail: true, canTellOffice: true });
    expect((await getAvailability(heard)).body).toMatchObject({ canBook: true, callbacks: true });
    expect((await postCallback(heard, callback)).status).toBe(200);
  });

  it("never returns the code outside the demo, and fails safely when delivery fails", async () => {
    const sent: string[] = [];
    const live = { ...demo({ mode: "database", canDeliverEmail: true, canTellOffice: true }), sendCode: async (_to: string, code: string) => void sent.push(code) };
    const ok = await postVerify(live, { email: person.email });
    expect(ok.status).toBe(200);
    expect(ok.body.demoCode).toBeUndefined();
    expect(sent).toHaveLength(1);
    const broken = { ...live, sendCode: async () => Promise.reject(new Error("provider down")) };
    expect(await postVerify(broken, { email: person.email })).toMatchObject({ status: 503, body: { error: "delivery-unavailable" } });
  });

  it("does not offer or record a text reminder until texts are built", async () => {
    const ctx = demo();
    expect((await getAvailability(ctx)).body.textReminders).toBe(false);
    const { holdId, challenge, code } = await holdAndCode(ctx);
    // Even a request that asks for a text is booked with email reminders only.
    const done = await postAppointment(ctx, { ...person, smsConsent: true, holdId, challenge, code, idempotencyKey: "k" });
    expect(done.body.status).toBe("confirmed");
    const jobs = ctx.ledger.pendingJobs("MM-1042");
    expect(jobs.map((j) => j.kind)).toContain("reminder-same-day");
    expect(jobs.every((j) => j.channel === "email")).toBe(true);
  });

  it("opens a booking from its emailed link, and shows no contact details", async () => {
    const ctx = demo();
    const booked = await bookVia(ctx);
    const opened = await postManage(ctx, { ref: booked.ref, manageToken: booked.manageToken });
    expect(opened).toEqual({ status: 200, body: { ref: booked.ref, status: "confirmed", version: 1, start: SLOT } });
    expect((await postManage(ctx, { ref: booked.ref, manageToken: "1.forged" })).status).toBe(403);
    // A token is good for its own reference only, and only until it expires.
    expect((await postManage(ctx, { ref: "MM-1043", manageToken: booked.manageToken })).status).toBe(403);
    expect((await postManage({ ...ctx, now: NOW + 46 * 86_400_000 }, { ref: booked.ref, manageToken: booked.manageToken })).status).toBe(403);
    expect((await postManage(ctx, { ref: "MM-9999", manageToken: signManage("test-secret", "MM-9999", NOW) })).status).toBe(404);
    await postCancel(ctx, { ref: booked.ref, manageToken: booked.manageToken, version: 1, idempotencyKey: "c1" });
    expect((await postManage(ctx, { ref: booked.ref, manageToken: booked.manageToken })).body).toMatchObject({ status: "cancelled", version: 2 });
  });

  it("sends the booking's email after a confirm, a move and a cancel", async () => {
    const asked: string[] = [];
    const ctx = { ...demo(), notify: async (ref: string) => void asked.push(ref) };
    const booked = await bookVia(ctx);
    expect(asked).toEqual([booked.ref]);
    const hold = await postHold(ctx, { start: LATER });
    await postChange(ctx, { ref: booked.ref, version: 1, holdId: hold.body.holdId, idempotencyKey: "m1", manageToken: booked.manageToken });
    await postCancel(ctx, { ref: booked.ref, version: 2, idempotencyKey: "c1", manageToken: booked.manageToken });
    expect(asked).toEqual([booked.ref, booked.ref, booked.ref]);
    // A refused request sends nothing.
    await postCancel(ctx, { ref: booked.ref, version: 2, idempotencyKey: "c2", manageToken: booked.manageToken });
    expect(asked).toHaveLength(3);
  });

  it("keeps the booking when its email cannot be sent", async () => {
    const ctx = { ...demo(), notify: async () => Promise.reject(new Error("provider down")) };
    const booked = await bookVia(ctx);
    expect(booked).toMatchObject({ status: "confirmed", ref: "MM-1042" });
    expect(ctx.ledger.getAppointment("MM-1042")?.status).toBe("confirmed");
    // The notice is still queued for the timed sender.
    expect(ctx.ledger.pendingJobs("MM-1042").map((j) => j.kind)).toContain("confirmation");
  });

  it("accepts the languages the firm's staff speak, and no other", async () => {
    const ctx = demo();
    const callback = { firstName: "Alex", phone: "(954) 555-0142", topic: "real-estate" };
    for (const language of ["en", "ru", "uk"]) {
      expect((await postCallback(ctx, { ...callback, language, idempotencyKey: `lang-${language}` })).status).toBe(200);
    }
    // Spanish is not offered: a hand-made request for it is refused, for a callback and for a booking.
    expect(await postCallback(ctx, { ...callback, language: "es", idempotencyKey: "lang-es" })).toMatchObject({ status: 400, body: { field: "language" } });
    const { holdId, challenge, code } = await holdAndCode(ctx);
    const refused = await postAppointment(ctx, { ...person, language: "es", holdId, challenge, code, idempotencyKey: "k-es" });
    expect(refused).toMatchObject({ status: 400, body: { field: "language" } });
  });

  it("records a callback, validates it, and never claims success on a storage failure", async () => {
    const ctx = demo();
    const request = { firstName: "Alex", phone: "(954) 555-0142", language: "ru", topic: "real-estate", idempotencyKey: "cb1" };
    expect(await postCallback(ctx, request)).toMatchObject({ status: 200, body: { ref: "CB-08" } });
    expect(await postCallback(ctx, { ...request, phone: "nope" })).toMatchObject({ status: 400, body: { field: "phone" } });
    ctx.ledger.failCallbackStorage = true;
    const failed = await postCallback(ctx, { ...request, idempotencyKey: "cb2" });
    expect(failed.status).toBe(503);
    expect(failed.body.ref).toBeUndefined();
  });
});
