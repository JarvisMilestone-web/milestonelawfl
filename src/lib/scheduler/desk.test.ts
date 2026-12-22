import { describe, expect, it } from "vitest";
import { INITIAL_CALL, OFFICE } from "./config";
import { deskAvailable, deskBlock, deskCallback, deskClosure, deskOverview, deskSession, deskSignin, deskSignout, deskStatus, deskUnblock, staffOf } from "./desk";
import type { DeskDeps } from "./desk";
import { DEMO_STAFF, isStaff, readSession, readSignin, SESSION_TTL_MS, sessionValue, SIGNIN_TTL_MS, signinEmail, signinLink, signinToken, staffList } from "./desk-auth";
import type { Mailer, OutgoingEmail } from "./delivery";
import { MemoryLedger } from "./ledger";
import type { Runtime } from "./runtime";
import { localToUtc } from "./time";
import type { Contact } from "./types";

const NY = "America/New_York";
const SECRET = "test-secret";
const NOW = localToUtc(2027, 1, 11, 9, 0, NY); // Monday
const SLOT = localToUtc(2027, 1, 12, 10, 30, NY);
const MINUTE = 60_000;
const NONCE = "a".repeat(32);
const OFFICE_INBOX = "intake@example.test";

const contact: Contact = { firstName: "Alex", lastName: "Rivera", phone: "(954) 555-0142", email: "alex@example.com", language: "ru", topic: "deed-review", smsConsent: false, verifiedChannel: "email" };

function setup(overrides: Partial<DeskDeps> = {}, mode: Runtime["mode"] = "database") {
  const ledger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
  const sent: OutgoingEmail[] = [];
  const mailer: Mailer = { async send(m) { sent.push(m); return { id: "1" }; } };
  const runtime: Runtime = { mode, ledger, secret: SECRET, canDeliverEmail: true, canTellOffice: true };
  const deps: DeskDeps = {
    runtime,
    env: { SCHEDULER_OFFICE_EMAIL: OFFICE_INBOX },
    now: NOW,
    nonce: NONCE,
    session: undefined,
    mailer,
    publicUrl: "https://example.test",
    newNonce: () => "b".repeat(32),
    ...overrides,
  };
  return { ledger, sent, deps };
}

const signedIn = (deps: DeskDeps, who = OFFICE_INBOX): DeskDeps => ({ ...deps, session: sessionValue(SECRET, who, deps.now) });

async function book(ledger: MemoryLedger, start = SLOT) {
  const hold = await ledger.placeHold({ serviceId: INITIAL_CALL.id, start, sessionKey: "s1", now: NOW });
  if (!hold.ok) throw new Error("hold failed");
  const done = await ledger.confirm({ holdId: hold.holdId, sessionKey: "s1", contact, idempotencyKey: `k-${start}`, now: NOW });
  if (done.status !== "confirmed") throw new Error("confirm failed");
  return done;
}

describe("the staff list", () => {
  it("is the office inbox unless a list is given", () => {
    expect(staffList({ SCHEDULER_OFFICE_EMAIL: " Intake@Example.test " })).toEqual(["intake@example.test"]);
    expect(staffList({ SCHEDULER_OFFICE_EMAIL: "intake@example.test", SCHEDULER_STAFF_EMAILS: "a@example.test, B@example.test;a@example.test not-an-address" })).toEqual(["a@example.test", "b@example.test"]);
    expect(staffList({})).toEqual([]);
    expect(isStaff(["a@example.test"], " A@Example.test ")).toBe(true);
    expect(isStaff(["a@example.test"], "c@example.test")).toBe(false);
  });
});

describe("the sign-in link", () => {
  it("is good for the address it was made for, in the browser that asked, for fifteen minutes", () => {
    const token = signinToken(SECRET, "Intake@Example.test", NONCE, NOW);
    expect(readSignin(SECRET, token, NONCE, NOW + 14 * MINUTE)).toBe("intake@example.test");
    expect(readSignin(SECRET, token, NONCE, NOW + SIGNIN_TTL_MS + 1)).toBeNull();
    // Another browser has another nonce: a forwarded link, or one opened by a mail scanner, opens nothing.
    expect(readSignin(SECRET, token, "c".repeat(32), NOW)).toBeNull();
    expect(readSignin("another-secret", token, NONCE, NOW)).toBeNull();
  });

  it("cannot be edited to name someone else, or reused as a session", () => {
    const token = signinToken(SECRET, "intake@example.test", NONCE, NOW);
    const [, exp, sig] = token.split(".");
    const forged = `${Buffer.from("boss@example.test").toString("base64url")}.${exp}.${sig}`;
    expect(readSignin(SECRET, forged, NONCE, NOW)).toBeNull();
    expect(readSession(SECRET, token, NOW)).toBeNull();
    expect(readSignin(SECRET, "nonsense", NONCE, NOW)).toBeNull();
    expect(readSignin(SECRET, `${token}.extra`, NONCE, NOW)).toBeNull();
  });

  it("rides in the fragment of the emailed link, with plain instructions", () => {
    const link = signinLink("https://example.test", "TOKEN");
    expect(link).toBe("https://example.test/desk/#signin=TOKEN");
    const email = signinEmail(link);
    expect(email.text).toContain(link);
    expect(email.text).toContain("15 minutes");
  });
});

describe("the session", () => {
  it("lasts twelve hours and cannot be forged", () => {
    const value = sessionValue(SECRET, "intake@example.test", NOW);
    expect(readSession(SECRET, value, NOW + SESSION_TTL_MS - MINUTE)).toBe("intake@example.test");
    expect(readSession(SECRET, value, NOW + SESSION_TTL_MS + 1)).toBeNull();
    expect(readSession("another-secret", value, NOW)).toBeNull();
    expect(readSession(SECRET, undefined, NOW)).toBeNull();
    expect(readSession("", value, NOW)).toBeNull();
  });
});

describe("opening the desk", () => {
  it("is switched off until the site has a database, email, a public address and someone on the staff list", () => {
    const { deps } = setup();
    expect(deskAvailable(deps)).toBe(true);
    expect(deskAvailable({ ...deps, mailer: null })).toBe(false);
    expect(deskAvailable({ ...deps, publicUrl: null })).toBe(false);
    expect(deskAvailable({ ...deps, env: {} })).toBe(false);
    expect(deskAvailable({ ...deps, runtime: { ...deps.runtime, mode: "closed", ledger: null } })).toBe(false);
    expect(deskStatus({ ...deps, mailer: null }).body).toMatchObject({ available: false, staff: null });
  });

  it("emails a link to staff, and answers a stranger the same way without sending anything", async () => {
    const { deps, sent } = setup();
    const staff = await deskSignin(deps, { email: "Intake@Example.test" });
    expect(staff).toMatchObject({ status: 200, body: { ok: true }, setNonce: NONCE });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("intake@example.test");
    expect(sent[0].text).toContain("https://example.test/desk/#signin=");

    const stranger = await deskSignin(deps, { email: "someone@example.com" });
    expect(stranger.status).toBe(200);
    expect(stranger.body).toEqual(staff.body);
    expect(sent).toHaveLength(1);
    expect((await deskSignin(deps, { email: "not an address" })).status).toBe(400);
  });

  it("gives a browser with no nonce a fresh one, and signs the link over it", async () => {
    const { deps, sent } = setup({ nonce: null });
    const answer = await deskSignin(deps, { email: OFFICE_INBOX });
    expect(answer.setNonce).toBe("b".repeat(32));
    const token = sent[0].text.split("#signin=")[1].split("\n")[0];
    expect(readSignin(SECRET, token, "b".repeat(32), NOW)).toBe(OFFICE_INBOX);
  });

  it("signs in with the emailed token, in the asking browser only", async () => {
    const { deps, sent } = setup();
    await deskSignin(deps, { email: OFFICE_INBOX });
    const token = sent[0].text.split("#signin=")[1].split("\n")[0];
    expect(deskSession({ ...deps, nonce: "c".repeat(32) }, { token }).status).toBe(403);
    expect(deskSession({ ...deps, nonce: null }, { token }).status).toBe(403);
    const ok = deskSession(deps, { token });
    expect(ok).toMatchObject({ status: 200, body: { staff: OFFICE_INBOX } });
    expect(staffOf({ ...deps, session: ok.setSession as string })).toBe(OFFICE_INBOX);
  });

  it("locks out an address the moment it leaves the staff list", () => {
    const { deps } = setup();
    const session = sessionValue(SECRET, "former@example.test", NOW);
    expect(staffOf({ ...deps, session, env: { SCHEDULER_STAFF_EMAILS: "former@example.test" } })).toBe("former@example.test");
    expect(staffOf({ ...deps, session })).toBeNull();
  });

  it("says so when the link could not be sent, and clears the session on sign-out", async () => {
    const failing: Mailer = { async send() { throw new Error("Email delivery failed with status 500"); } };
    const { deps } = setup({ mailer: failing });
    expect((await deskSignin(deps, { email: OFFICE_INBOX })).status).toBe(503);
    expect(deskSignout()).toMatchObject({ setSession: null });
  });

  it("in the demonstration shows the link on the page for one fixed address and sends nothing", async () => {
    const { deps, sent } = setup({ env: {}, mailer: null, publicUrl: null }, "demo");
    const answer = await deskSignin(deps, { email: DEMO_STAFF });
    expect(String(answer.body.demoLink)).toMatch(/^\/desk\/#signin=/);
    expect((await deskSignin(deps, { email: "intake@example.test" })).body.demoLink).toBeUndefined();
    expect(sent).toHaveLength(0);
  });
});

describe("what the desk shows and does", () => {
  it("shows nothing and does nothing without a signed-in member of staff", async () => {
    const { deps, ledger } = setup();
    await book(ledger);
    expect((await deskOverview(deps)).status).toBe(401);
    expect((await deskCallback(deps, { ref: "CB-08", action: "take" })).status).toBe(401);
    expect((await deskBlock(deps, { resourceId: "attorney-1", start: SLOT, end: SLOT + 60 * MINUTE })).status).toBe(401);
    expect((await deskUnblock(deps, { id: "b1" })).status).toBe(401);
    expect((await deskClosure(deps, { date: "2027-01-15" })).status).toBe(401);
    const forged = { ...deps, session: sessionValue("another-secret", OFFICE_INBOX, NOW) };
    expect((await deskOverview(forged)).status).toBe(401);
  });

  it("shows the calls ahead with how to reach each person, and the callback queue", async () => {
    const { deps, ledger } = setup();
    await book(ledger);
    await ledger.requestCallback({ firstName: "Sam", phone: "305 555 0199", language: "uk", topic: "real-estate", idempotencyKey: "cb1", now: NOW });
    const { status, body } = await deskOverview(signedIn(deps));
    expect(status).toBe(200);
    expect(body.staff).toBe(OFFICE_INBOX);
    expect(body.appointments).toMatchObject([{ ref: "MM-1042", start: SLOT, firstName: "Alex", lastName: "Rivera", phone: "(954) 555-0142", email: "alex@example.com", language: "ru", topic: "deed-review", status: "confirmed" }]);
    expect(body.callbacks).toMatchObject([{ ref: "CB-08", firstName: "Sam", status: "open", owner: null }]);
    expect(body.officeFailed).toBe(0);
  });

  it("lets staff take a callback, finish it or put it back, and records who did", async () => {
    const { deps, ledger } = setup();
    await ledger.requestCallback({ firstName: "Sam", phone: "305 555 0199", language: "en", topic: "real-estate", idempotencyKey: "cb1", now: NOW });
    const staff = signedIn(deps);
    expect((await deskCallback(staff, { ref: "CB-08", action: "take" })).body).toMatchObject({ status: "assigned", owner: OFFICE_INBOX });
    expect((await deskCallback(staff, { ref: "CB-08", action: "reopen" })).body).toMatchObject({ status: "open", owner: null });
    expect((await deskCallback(staff, { ref: "CB-08", action: "done" })).body).toMatchObject({ status: "done", owner: OFFICE_INBOX });
    expect((await deskCallback(staff, { ref: "CB-99", action: "done" })).status).toBe(404);
    expect((await deskCallback(staff, { ref: "CB-08", action: "delete" })).status).toBe(400);
    expect(ledger.audit.filter((a) => a.action.startsWith("callback-") && a.actor === OFFICE_INBOX).map((a) => a.action)).toEqual(["callback-take", "callback-reopen", "callback-done"]);
  });

  it("blocks time off the booking page, and gives it back", async () => {
    const { deps, ledger } = setup();
    const staff = signedIn(deps);
    const from = localToUtc(2027, 1, 13, 9, 0, NY);
    const to = localToUtc(2027, 1, 13, 12, 0, NY);
    const open = async () => (await ledger.availability(INITIAL_CALL.id, NOW)).filter((s) => s.start >= from && s.start < to && s.resourceIds.includes("attorney-1")).length;
    expect(await open()).toBe(6);
    const blocked = await deskBlock(staff, { resourceId: "attorney-1", start: from, end: to, note: "Court\nappearance" });
    expect(blocked.status).toBe(200);
    expect(await open()).toBe(0);
    const overview = (await deskOverview(staff)).body as { blocks: Array<{ id: string; note: string }> };
    expect(overview.blocks).toMatchObject([{ resourceId: "attorney-1", start: from, end: to, note: "Court appearance" }]);
    expect((await deskUnblock(staff, { id: overview.blocks[0].id })).status).toBe(200);
    expect(await open()).toBe(6);
    expect((await deskUnblock(staff, { id: overview.blocks[0].id })).status).toBe(404);
  });

  it("never blocks over a booked call: it names the booking so staff can phone first", async () => {
    const { deps, ledger } = setup();
    const booked = await book(ledger);
    const staff = signedIn(deps);
    const clash = await deskBlock(staff, { resourceId: booked.resourceId, start: SLOT - 30 * MINUTE, end: SLOT + 60 * MINUTE });
    expect(clash).toMatchObject({ status: 409, body: { error: "has-booking", refs: ["MM-1042"] } });
    expect(ledger.getAppointment("MM-1042")?.status).toBe("confirmed");
    // Bad input never reaches the calendar.
    expect((await deskBlock(staff, { resourceId: "attorney-1", start: SLOT, end: SLOT })).status).toBe(400);
    expect((await deskBlock(staff, { resourceId: "no-such-line", start: SLOT + 86_400_000, end: SLOT + 90_000_000 })).status).toBe(400);
    expect((await deskBlock(staff, { resourceId: "attorney-1", start: NOW - 120 * MINUTE, end: NOW - 60 * MINUTE })).status).toBe(400);
  });

  it("closes a date to new bookings, keeps calls already booked that day, and can open it again", async () => {
    const { deps, ledger } = setup();
    await book(ledger);
    const staff = signedIn(deps);
    const slotsOn = async (date: string) => (await ledger.availability(INITIAL_CALL.id, NOW)).filter((s) => new Intl.DateTimeFormat("en-CA", { timeZone: NY }).format(s.start) === date).length;
    expect(await slotsOn("2027-01-12")).toBeGreaterThan(0);
    const closed = await deskClosure(staff, { date: "2027-01-12", reason: "Office move" });
    expect(closed).toMatchObject({ status: 200, body: { ok: true, booked: ["MM-1042"] } });
    expect(await slotsOn("2027-01-12")).toBe(0);
    expect(ledger.getAppointment("MM-1042")?.status).toBe("confirmed");
    const listed = ((await deskOverview(staff)).body as { closures: Array<{ date: string; reason: string | null }> }).closures;
    expect(listed).toContainEqual({ date: "2027-01-12", reason: "Office move" });
    expect((await deskClosure(staff, { date: "2027-01-12", remove: true })).status).toBe(200);
    expect(await slotsOn("2027-01-12")).toBeGreaterThan(0);
    expect((await deskClosure(staff, { date: "2027-01-12", remove: true })).status).toBe(404);
    expect((await deskClosure(staff, { date: "2026-12-01" })).status).toBe(400);
    expect((await deskClosure(staff, { date: "tomorrow" })).status).toBe(400);
  });

  it("can open again a date the office started out closed on", async () => {
    const office = { ...OFFICE, closures: ["2027-01-13"] };
    const ledger = new MemoryLedger(office, [INITIAL_CALL]);
    const { deps } = setup();
    const staff = signedIn({ ...deps, runtime: { ...deps.runtime, ledger } });
    const count = async () => (await ledger.availability(INITIAL_CALL.id, NOW)).filter((s) => new Intl.DateTimeFormat("en-CA", { timeZone: NY }).format(s.start) === "2027-01-13").length;
    expect(await count()).toBe(0);
    expect((await deskClosure(staff, { date: "2027-01-13", remove: true })).status).toBe(200);
    expect(await count()).toBeGreaterThan(0);
    expect(office.closures).toEqual(["2027-01-13"]);
  });
});
