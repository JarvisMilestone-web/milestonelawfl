import { describe, expect, it } from "vitest";
import { INITIAL_CALL, OFFICE } from "./config";
import type { Mailer, OutgoingEmail } from "./delivery";
import { MemoryLedger } from "./ledger";
import type { OfficeNotice } from "./ledger";
import { officeEmailFrom, renderOfficeNotice, sendOfficeNotices } from "./office";
import { getRuntime } from "./runtime";
import { localToUtc } from "./time";
import type { Contact } from "./types";

const NY = "America/New_York";
const NOW = localToUtc(2027, 1, 11, 9, 0, NY);
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const LATER = localToUtc(2027, 1, 14, 9, 0, NY);
const MINUTE = 60_000;

const contact: Contact = {
  firstName: "Alex",
  lastName: "Rivera",
  phone: "(954) 555-0142",
  email: "alex@example.com",
  language: "ru",
  topic: "deed-review",
  smsConsent: false,
  verifiedChannel: "email",
};

async function book(ledger: MemoryLedger, start = SLOT, now = NOW, key = "k1") {
  const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start, sessionKey: "s1", now });
  if (!hold.ok) throw new Error("hold failed");
  const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact, idempotencyKey: key, now });
  if (done.status !== "confirmed") throw new Error("confirm failed");
  return done;
}

function outbox(fail = false) {
  const sent: OutgoingEmail[] = [];
  const mailer: Mailer = {
    async send(message) {
      if (fail) throw new Error("Email delivery failed with status 500");
      sent.push(message);
      return { id: "id-1" };
    },
  };
  return { sent, mailer };
}

describe("what the ledger records for the office", () => {
  it("writes one notice for a booking, a move, a cancellation and a callback request", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    const booked = await book(ledger);
    const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start: LATER, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("hold failed");
    await ledger.reschedule({ ref: booked.ref, expectedVersion: 1, holdId: hold.holdId, sessionKey: "s1", idempotencyKey: "m1", now: NOW });
    await ledger.cancel({ ref: booked.ref, expectedVersion: 2, idempotencyKey: "c1", now: NOW });
    await ledger.requestCallback({ firstName: "Sam", phone: "305 555 0199", language: "uk", topic: "real-estate", idempotencyKey: "cb1", now: NOW });

    expect(ledger.officeNotices.map((n) => [n.kind, n.ref])).toEqual([
      ["booked", "MM-1042"],
      ["moved", "MM-1042"],
      ["cancelled", "MM-1042"],
      ["callback", "CB-08"],
    ]);
    expect(ledger.officeNotices[1]).toMatchObject({ start: LATER, priorStart: SLOT });
    expect(ledger.officeNotices[3]).toMatchObject({ firstName: "Sam", phone: "305 555 0199", language: "uk" });
  });

  it("writes nothing for a request that changed nothing", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    const booked = await book(ledger);
    // A replayed confirmation, a stale cancel and a repeated callback are not new events.
    await ledger.confirm({ holdId: "gone", sessionKey: "s1", contact, idempotencyKey: "k1", now: NOW });
    await ledger.cancel({ ref: booked.ref, expectedVersion: 9, idempotencyKey: "c-stale", now: NOW });
    const callback = { firstName: "Sam", phone: "305 555 0199", language: "en" as const, topic: "real-estate" as const, idempotencyKey: "cb1", now: NOW };
    await ledger.requestCallback(callback);
    await ledger.requestCallback(callback);
    expect(ledger.officeNotices.map((n) => n.kind)).toEqual(["booked", "callback"]);
  });
});

describe("the office email", () => {
  const base: OfficeNotice = {
    id: "o1",
    kind: "booked",
    ref: "MM-1042",
    firstName: "Alex",
    lastName: "Rivera",
    phone: "(954) 555-0142",
    email: "alex@example.com",
    language: "ru",
    topic: "deed-review",
    start: SLOT,
    attempt: 1,
    createdAt: NOW,
  };

  it("says who, when and how to reach them, in office time", () => {
    const { subject, text } = renderOfficeNotice(base);
    expect(subject).toBe("New call booked · MM-1042 · Tue, Jan 12, 10:30 AM");
    expect(text).toContain("Tuesday, January 12, 2027 at 10:30 AM Eastern");
    expect(text).toContain("Alex Rivera");
    expect(text).toContain("(954) 555-0142");
    expect(text).toContain("alex@example.com");
    expect(text).toContain("Deed review");
    expect(text).toContain("Russian");
    expect(text).toContain("No facts of the matter were collected");
  });

  it("shows both times for a move, the old time for a cancellation, and no time for a callback", () => {
    const moved = renderOfficeNotice({ ...base, kind: "moved", start: LATER, priorStart: SLOT });
    expect(moved.subject).toBe("Call moved · MM-1042 · now Thu, Jan 14, 9:00 AM");
    expect(moved.text).toMatch(/New time:\s+Thursday, January 14, 2027 at 9:00 AM Eastern/);
    expect(moved.text).toMatch(/Was:\s+Tuesday, January 12, 2027 at 10:30 AM Eastern/);

    const cancelled = renderOfficeNotice({ ...base, kind: "cancelled" });
    expect(cancelled.subject).toBe("Call cancelled · MM-1042 · was Tue, Jan 12, 10:30 AM");

    const callback = renderOfficeNotice({ ...base, kind: "callback", ref: "CB-08", lastName: undefined, email: undefined, start: undefined });
    expect(callback.subject).toBe("Callback requested · CB-08 · Alex");
    expect(callback.text).toContain("This is not an appointment");
    expect(callback.text).not.toContain("Email:");
    expect(callback.text).not.toContain("When:");
  });

  it("keeps a name with a line break from forging a header or a second line", () => {
    const { subject, text } = renderOfficeNotice({ ...base, kind: "callback", firstName: "Alex\r\nBcc: someone@example.com", lastName: undefined, start: undefined });
    expect(subject).not.toMatch(/[\r\n]/);
    expect(text).toContain("Alex Bcc: someone@example.com");
    expect(text.split("\n").filter((line) => line.startsWith("Bcc:"))).toEqual([]);
  });

  it("is the same message on a retry, so the provider delivers it once", () => {
    expect(renderOfficeNotice(base)).toEqual(renderOfficeNotice({ ...base, attempt: 3 }));
  });
});

describe("sending to the office", () => {
  it("sends each waiting notice once, to the office address", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    await book(ledger);
    const { sent, mailer } = outbox();
    const first = await sendOfficeNotices({ ledger, mailer, to: "intake@example.test", now: NOW });
    expect(first).toEqual({ taken: 1, sent: 1, retry: 0, failed: 0 });
    expect(sent[0]).toMatchObject({ to: "intake@example.test", idempotencyKey: `office-${ledger.officeNotices[0].id}` });
    expect(sent[0].html).toBeUndefined();
    // Nothing is left to send.
    expect(await sendOfficeNotices({ ledger, mailer, to: "intake@example.test", now: NOW + MINUTE })).toMatchObject({ taken: 0 });
    expect(sent).toHaveLength(1);
  });

  it("retries a failed send with a growing wait, then marks it failed for a person to see", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    await book(ledger);
    const { mailer } = outbox(true);
    const deps = { ledger, mailer, to: "intake@example.test" };
    expect(await sendOfficeNotices({ ...deps, now: NOW })).toMatchObject({ taken: 1, retry: 1 });
    // Still inside the two-minute wait: not offered again.
    expect(await sendOfficeNotices({ ...deps, now: NOW + MINUTE })).toMatchObject({ taken: 0 });
    let at = NOW;
    for (const wait of [2, 4, 8]) {
      at += wait * MINUTE;
      expect(await sendOfficeNotices({ ...deps, now: at })).toMatchObject({ taken: 1, retry: 1 });
    }
    at += 16 * MINUTE;
    expect(await sendOfficeNotices({ ...deps, now: at })).toMatchObject({ taken: 1, failed: 1 });
    expect(ledger.officeNotices[0]).toMatchObject({ status: "failed", attempt: 5, lastError: "Email delivery failed with status 500" });
    expect(await sendOfficeNotices({ ...deps, now: at + 60 * MINUTE })).toMatchObject({ taken: 0 });
  });

  it("delivers after a failure without sending twice", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    await book(ledger);
    await sendOfficeNotices({ ledger, mailer: outbox(true).mailer, to: "intake@example.test", now: NOW });
    const { sent, mailer } = outbox();
    expect(await sendOfficeNotices({ ledger, mailer, to: "intake@example.test", now: NOW + 2 * MINUTE })).toMatchObject({ sent: 1 });
    expect(await sendOfficeNotices({ ledger, mailer, to: "intake@example.test", now: NOW + 10 * MINUTE })).toMatchObject({ taken: 0 });
    expect(sent).toHaveLength(1);
  });

  it("never stores a name or a number as the reason for a failure", async () => {
    const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
    await book(ledger);
    const mailer: Mailer = {
      async send() {
        throw new Error("could not reach alex@example.com at (954) 555-0142");
      },
    };
    await sendOfficeNotices({ ledger, mailer, to: "intake@example.test", now: NOW });
    expect(ledger.officeNotices[0].lastError).toBe("send-error");
  });
});

describe("the office address setting", () => {
  it("accepts one plain address and nothing else", () => {
    expect(officeEmailFrom({ SCHEDULER_OFFICE_EMAIL: " intake@example.test " })).toBe("intake@example.test");
    expect(officeEmailFrom({})).toBeNull();
    expect(officeEmailFrom({ SCHEDULER_OFFICE_EMAIL: "not an address" })).toBeNull();
    expect(officeEmailFrom({ SCHEDULER_OFFICE_EMAIL: "a@example.test, b@example.test" })).toBeNull();
    expect(officeEmailFrom({ SCHEDULER_OFFICE_EMAIL: "Intake <intake@example.test>" })).toBeNull();
  });

  it("keeps booking closed on a deployment that has email but no office address", () => {
    const env = { NODE_ENV: "production", SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "k", SCHEDULER_SECRET: "s", RESEND_API_KEY: "r", SCHEDULER_FROM_EMAIL: "calls@example.test" };
    expect(getRuntime(env)).toMatchObject({ mode: "database", canDeliverEmail: true, canTellOffice: false });
    expect(getRuntime({ ...env, SCHEDULER_OFFICE_EMAIL: "intake@example.test" })).toMatchObject({ canTellOffice: true });
    // An office address is no use without a way to send to it.
    expect(getRuntime({ ...env, RESEND_API_KEY: undefined, SCHEDULER_OFFICE_EMAIL: "intake@example.test" })).toMatchObject({ canTellOffice: false });
  });
});
