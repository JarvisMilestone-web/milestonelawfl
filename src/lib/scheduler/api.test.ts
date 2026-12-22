import { describe, expect, it } from "vitest";
import { getAvailability, postAppointment, postCallback, postCancel, postChange, postHold, postVerify } from "./api";
import type { Ctx } from "./api";
import { INITIAL_CALL, OFFICE } from "./config";
import { MemoryLedger } from "./ledger";
import type { Runtime } from "./runtime";
import { localToUtc } from "./time";

const NY = "America/New_York";
const NOW = localToUtc(2027, 1, 11, 8, 0, NY);
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const LATER = localToUtc(2027, 1, 14, 9, 0, NY);

function demo(overrides: Partial<Runtime> = {}): Ctx & { ledger: MemoryLedger } {
  const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
  const runtime: Runtime = { mode: "demo", ledger, secret: "test-secret", canDeliverEmail: false, ...overrides };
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

  it("never returns the code outside the demo, and fails safely when delivery fails", async () => {
    const sent: string[] = [];
    const live = { ...demo({ mode: "database", canDeliverEmail: true }), sendCode: async (_to: string, code: string) => void sent.push(code) };
    const ok = await postVerify(live, { email: person.email });
    expect(ok.status).toBe(200);
    expect(ok.body.demoCode).toBeUndefined();
    expect(sent).toHaveLength(1);
    const broken = { ...live, sendCode: async () => Promise.reject(new Error("provider down")) };
    expect(await postVerify(broken, { email: person.email })).toMatchObject({ status: 503, body: { error: "delivery-unavailable" } });
  });

  it("records a callback, validates it, and never claims success on a storage failure", async () => {
    const ctx = demo();
    const request = { firstName: "Alex", phone: "(954) 555-0142", language: "es", topic: "real-estate", idempotencyKey: "cb1" };
    expect(await postCallback(ctx, request)).toMatchObject({ status: 200, body: { ref: "CB-08" } });
    expect(await postCallback(ctx, { ...request, phone: "nope" })).toMatchObject({ status: 400, body: { field: "phone" } });
    ctx.ledger.failCallbackStorage = true;
    const failed = await postCallback(ctx, { ...request, idempotencyKey: "cb2" });
    expect(failed.status).toBe(503);
    expect(failed.body.ref).toBeUndefined();
  });
});
