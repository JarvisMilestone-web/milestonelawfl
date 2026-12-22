import { describe, expect, it } from "vitest";
import { INITIAL_CALL, OFFICE } from "./config";
import type { Mailer, OutgoingEmail } from "./delivery";
import { MemoryLedger } from "./ledger";
import { manageLink, publicUrlFrom, sendDueNotices } from "./notify";
import type { SendDeps } from "./notify";
import { localToUtc } from "./time";
import { bearerMatches, checkManage } from "./tokens";
import type { Contact } from "./types";

const NY = "America/New_York";
const NOW = localToUtc(2027, 1, 11, 8, 0, NY);
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const LATER = localToUtc(2027, 1, 14, 9, 0, NY);
const HOUR = 3_600_000;
const MIN = 60_000;
const SECRET = "test-secret";

const person: Contact = {
  firstName: "Alex",
  lastName: "Taylor",
  phone: "(954) 555-0142",
  email: "alex@example.com",
  language: "en",
  topic: "wills-trusts",
  smsConsent: false,
  verifiedChannel: "email",
};

/** A mailer that records every attempt and can be told to fail. */
function outbox() {
  const attempts: OutgoingEmail[] = [];
  const sent: OutgoingEmail[] = [];
  const state = { failures: 0, error: "Email delivery failed with status 500" };
  const mailer: Mailer = {
    async send(message) {
      attempts.push(message);
      if (state.failures > 0) {
        state.failures -= 1;
        throw new Error(state.error);
      }
      sent.push(message);
      return { id: `msg_${sent.length}` };
    },
  };
  return { attempts, sent, state, mailer };
}

function setup() {
  const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
  const box = outbox();
  const at = (now: number, publicUrl: string | null = "https://example.test"): SendDeps => ({
    ledger,
    mailer: box.mailer,
    secret: SECRET,
    publicUrl,
    now,
  });
  return { ledger, box, at };
}

async function book(ledger: MemoryLedger, contact: Contact = person, start = SLOT) {
  const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start, sessionKey: "s1", now: NOW });
  if (!hold.ok) throw new Error("no hold");
  const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact, idempotencyKey: `book-${start}`, now: NOW });
  if (done.status !== "confirmed") throw new Error("not confirmed");
  return done;
}

describe("sending the queued notices", () => {
  it("sends the confirmation at once, and only the confirmation", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    expect(await sendDueNotices(at(NOW), { ref: booked.ref })).toEqual({ taken: 1, sent: 1, retry: 0, failed: 0, withdrawn: 0 });
    const mail = box.sent[0];
    expect(mail.to).toBe("alex@example.com");
    expect(mail.subject).toBe("Your call is confirmed for Tue, Jan 12 at 10:30 AM ET");
    expect(mail.idempotencyKey).toMatch(/^notice-j_\d+$/);
    expect(mail.attachments).toHaveLength(1);
    expect(mail.attachments?.[0].filename).toBe("call.ics");
    expect(ledger.pendingJobs(booked.ref).map((j) => j.kind)).toEqual(["reminder-day-before", "reminder-same-day"]);
    expect(ledger.audit.some((a) => a.action === "notice-sent" && a.ref === booked.ref)).toBe(true);
    // Asking again sends nothing more.
    expect((await sendDueNotices(at(NOW), { ref: booked.ref })).taken).toBe(0);
    expect(box.sent).toHaveLength(1);
  });

  it("puts a working manage link in the email, with the token in the fragment", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    await sendDueNotices(at(NOW), { ref: booked.ref });
    const found = box.sent[0].text.match(/https:\/\/example\.test\/schedule\/#manage=(MM-\d+)\.(\S+)/);
    expect(found).not.toBeNull();
    expect(found![1]).toBe(booked.ref);
    expect(checkManage(SECRET, found![2], booked.ref, NOW)).toBe(true);
    expect(checkManage(SECRET, found![2], "MM-9999", NOW)).toBe(false);
    // Nothing identifying rides in a query string, which servers do log.
    expect(found![0]).not.toContain("?");
  });

  it("retries a failed send with the identical request, so the provider can deliver it once", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    box.state.failures = 1;
    expect(await sendDueNotices(at(NOW), { ref: booked.ref })).toMatchObject({ taken: 1, retry: 1, sent: 0 });
    // Backing off: not offered again for two minutes.
    expect((await sendDueNotices(at(NOW + MIN), { ref: booked.ref })).taken).toBe(0);
    expect(await sendDueNotices(at(NOW + 3 * MIN), { ref: booked.ref })).toMatchObject({ taken: 1, sent: 1 });
    expect(box.attempts).toHaveLength(2);
    expect(box.attempts[1]).toEqual(box.attempts[0]);
    expect(box.sent).toHaveLength(1);
  });

  it("gives up after five attempts, records it, and keeps addresses out of the error", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    box.state.failures = 99;
    box.state.error = "connect failed while sending to alex@example.com";
    let last = await sendDueNotices(at(NOW), { ref: booked.ref });
    for (let i = 1; i < 5; i++) last = await sendDueNotices(at(NOW + i * 20 * MIN), { ref: booked.ref });
    expect(last).toMatchObject({ taken: 1, failed: 1 });
    const job = ledger.jobs.find((j) => j.ref === booked.ref && j.kind === "confirmation")!;
    expect(job).toMatchObject({ status: "failed", attempts: 5, lastError: "send-error" });
    expect(ledger.audit.some((a) => a.action === "notice-failed")).toBe(true);
    // A failed notice is not picked up again (checked before the first reminder falls due).
    expect((await sendDueNotices(at(NOW + 2 * HOUR), { ref: booked.ref })).taken).toBe(0);
    expect(job.attempts).toBe(5);
  });

  it("sends each reminder at its time, by email even where a text was asked for", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger, { ...person, smsConsent: true });
    await sendDueNotices(at(NOW), { ref: booked.ref });
    expect((await sendDueNotices(at(SLOT - 24 * HOUR - MIN))).taken).toBe(0);
    expect(await sendDueNotices(at(SLOT - 24 * HOUR))).toMatchObject({ taken: 1, sent: 1 });
    expect(box.sent[1].subject).toBe("Reminder: your call is on Tue, Jan 12 at 10:30 AM ET");
    expect(await sendDueNotices(at(SLOT - 2 * HOUR))).toMatchObject({ taken: 1, sent: 1 });
    expect(box.sent[2].subject).toBe("Today at 10:30 AM ET: your call with Muroff, Milestone & Milestone");
    expect(box.sent[2].to).toBe("alex@example.com");
    expect(box.sent[1].attachments).toBeUndefined();
    expect(ledger.pendingJobs(booked.ref)).toHaveLength(0);
  });

  it("never sends a reminder late", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    await sendDueNotices(at(NOW), { ref: booked.ref });
    // The sender was down until an hour before the call: only the same-day reminder still makes sense.
    expect(await sendDueNotices(at(SLOT - HOUR))).toMatchObject({ taken: 1, sent: 1 });
    expect(box.sent[1].subject).toMatch(/^Today at/);
    expect(ledger.jobs.find((j) => j.kind === "reminder-day-before")).toMatchObject({ status: "cancelled", lastError: "too-late" });

    const other = setup();
    const second = await book(other.ledger);
    // Nothing at all goes out for a call that has already started.
    expect(await sendDueNotices(other.at(SLOT + MIN))).toMatchObject({ taken: 0, sent: 0 });
    expect(other.box.attempts).toHaveLength(0);
    expect(other.ledger.pendingJobs(second.ref)).toHaveLength(0);
  });

  it("tells the visitor a call was moved, and withdraws the old reminders", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    await sendDueNotices(at(NOW), { ref: booked.ref });
    const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start: LATER, sessionKey: "s1", now: NOW });
    if (!hold.ok) throw new Error("no hold");
    await ledger.reschedule({ ref: booked.ref, expectedVersion: 1, holdId: hold.holdId, sessionKey: "s1", idempotencyKey: "move-1", now: NOW });
    expect(await sendDueNotices(at(NOW), { ref: booked.ref })).toMatchObject({ taken: 1, sent: 1 });
    expect(box.sent[1].subject).toBe("Your call has been moved to Thu, Jan 14 at 9:00 AM ET");
    const calendar = box.sent[1].attachments![0].content;
    expect(calendar).toContain(`UID:${booked.ref}@milestonelawfl.com`);
    expect(calendar).toContain("SEQUENCE:1");
    // The old day's reminders never go out.
    expect((await sendDueNotices(at(SLOT - 2 * HOUR))).taken).toBe(0);
    expect(box.sent).toHaveLength(2);
  });

  it("sends one cancellation, and withdraws a notice that was being sent when the call was cancelled", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    const inFlight = await ledger.claimJobs({ now: NOW, ref: booked.ref });
    await ledger.cancel({ ref: booked.ref, expectedVersion: 1, idempotencyKey: "cancel-1", now: NOW });
    expect(await ledger.finishJob({ jobId: inFlight[0].jobId, ok: true, now: NOW })).toBe("cancelled");
    expect(await sendDueNotices(at(NOW), { ref: booked.ref })).toMatchObject({ taken: 1, sent: 1 });
    const mail = box.sent[0];
    expect(mail.subject).toBe("Your call on Tue, Jan 12 has been cancelled");
    expect(mail.attachments).toBeUndefined();
    expect(mail.text).toContain("https://example.test/schedule/");
    expect(mail.text).not.toContain("#manage=");
    expect((await sendDueNotices(at(SLOT - 2 * HOUR))).taken).toBe(0);
  });

  it("lets only one of two senders take a notice", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    const reports = await Promise.all([sendDueNotices(at(NOW), { ref: booked.ref }), sendDueNotices(at(NOW), { ref: booked.ref })]);
    expect(reports.map((r) => r.taken).sort()).toEqual([0, 1]);
    expect(box.sent).toHaveLength(1);
  });

  it("gives the phone numbers and no link when the site has no public address", async () => {
    const { ledger, box, at } = setup();
    const booked = await book(ledger);
    await sendDueNotices(at(NOW, null), { ref: booked.ref });
    expect(box.sent[0].text).toContain("Call 954.454.4522 (Broward)");
    expect(box.sent[0].text).not.toContain("http");
  });
});

describe("sender settings", () => {
  it("accepts only a real http(s) address as the public address", () => {
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "https://example.test/" })).toBe("https://example.test");
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "  https://example.test  " })).toBe("https://example.test");
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "example.test" })).toBeNull();
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "javascript:alert(1)" })).toBeNull();
    expect(publicUrlFrom({})).toBeNull();
    // With no setting, links follow the project's production domain.
    expect(publicUrlFrom({ VERCEL_PROJECT_PRODUCTION_URL: "milestonelawfl.com" })).toBe("https://milestonelawfl.com");
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "https://example.test", VERCEL_PROJECT_PRODUCTION_URL: "milestonelawfl.com" })).toBe("https://example.test");
    // A setting that is present but wrong is never silently replaced.
    expect(publicUrlFrom({ SCHEDULER_PUBLIC_URL: "example.test", VERCEL_PROJECT_PRODUCTION_URL: "milestonelawfl.com" })).toBeNull();
    expect(publicUrlFrom({ VERCEL_PROJECT_PRODUCTION_URL: "evil.test/path?x" })).toBeNull();
    expect(manageLink("https://example.test", "MM-1042", "9.sig")).toBe("https://example.test/schedule/#manage=MM-1042.9.sig");
  });

  it("runs the timed sender only for the exact bearer secret", () => {
    expect(bearerMatches("Bearer s3cret", "s3cret")).toBe(true);
    expect(bearerMatches("Bearer s3cret ", "s3cret")).toBe(false);
    expect(bearerMatches("bearer s3cret", "s3cret")).toBe(false);
    expect(bearerMatches(null, "s3cret")).toBe(false);
    expect(bearerMatches("Bearer ", "")).toBe(false);
    expect(bearerMatches("Bearer undefined", undefined)).toBe(false);
  });
});
