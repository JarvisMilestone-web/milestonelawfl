import { DEMO_STAFF, isStaff, readSession, readSignin, sessionValue, signinEmail, signinLink, signinToken, staffList } from "./desk-auth";
import type { Mailer } from "./delivery";
import type { Runtime } from "./runtime";

/**
 * The staff desk's server side: signing in, and the handful of things a
 * signed-in member of staff can read and do.
 *
 * Nothing here trusts the browser. Every read and every action first works
 * out who is asking from the signed session cookie, checks that address is
 * still on the staff list, and passes it to the ledger as the actor, where it
 * is written to the audit trail.
 */

type Env = Record<string, string | undefined>;

export interface DeskDeps {
  runtime: Runtime;
  env: Env;
  now: number;
  /** The random value left in the asking browser's cookie, if any. */
  nonce: string | null;
  /** The session cookie's value, if any. */
  session: string | undefined;
  mailer: Mailer | null;
  /** The site's public address, for the emailed link. */
  publicUrl: string | null;
  /** Makes a fresh random value for the nonce cookie. */
  newNonce: () => string;
}

export interface DeskResult {
  status: number;
  body: Record<string, unknown>;
  /** Set the nonce cookie to this value. */
  setNonce?: string;
  /** Set the session cookie to this value; null clears it. */
  setSession?: string | null;
}

const UNAUTHORIZED: DeskResult = { status: 401, body: { error: "signed-out" } };
const UNAVAILABLE: DeskResult = { status: 503, body: { error: "unavailable" } };
const bad = (field: string): DeskResult => ({ status: 400, body: { error: "invalid", field } });

const isAddress = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);

function staffOn(deps: DeskDeps): string[] {
  return deps.runtime.mode === "demo" ? [DEMO_STAFF] : staffList(deps.env);
}

/**
 * Whether the desk can be used on this deployment at all. Outside the
 * demonstration it needs the database, a way to email the link, somewhere to
 * point the link, and at least one address on the staff list.
 */
export function deskAvailable(deps: DeskDeps): boolean {
  const { runtime } = deps;
  if (!runtime.ledger || !runtime.secret) return false;
  if (runtime.mode === "demo") return true;
  return runtime.mode === "database" && deps.mailer !== null && deps.publicUrl !== null && staffOn(deps).length > 0;
}

/** The signed-in member of staff, or null. Checked against the staff list on every request. */
export function staffOf(deps: DeskDeps): string | null {
  if (!deskAvailable(deps)) return null;
  const who = readSession(deps.runtime.secret, deps.session, deps.now);
  return who && isStaff(staffOn(deps), who) ? who : null;
}

export function deskStatus(deps: DeskDeps): DeskResult {
  return { status: 200, body: { available: deskAvailable(deps), demo: deps.runtime.mode === "demo", staff: staffOf(deps) } };
}

/**
 * Ask for a sign-in link. When email is working the answer is the same whether
 * or not the address is on the staff list, so the form does not say who is.
 * One known limit: during an email outage a listed address is told the link
 * could not be sent, and an unlisted one is not. Knowing an address is listed
 * gives no access; the link still has to arrive in that mailbox and be opened
 * in the browser that asked for it.
 */
export async function deskSignin(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  if (!deskAvailable(deps)) return UNAVAILABLE;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isAddress(email) || email.length > 200) return bad("email");
  const nonce = deps.nonce && /^[a-f0-9]{32}$/.test(deps.nonce) ? deps.nonce : deps.newNonce();
  const answer: DeskResult = { status: 200, body: { ok: true }, setNonce: nonce };
  if (!isStaff(staffOn(deps), email)) return answer;

  const token = signinToken(deps.runtime.secret, email, nonce, deps.now);
  if (deps.runtime.mode === "demo") {
    // Nothing is sent in the demonstration; the link is shown on the page instead.
    return { ...answer, body: { ok: true, demoLink: `/desk/#signin=${token}` } };
  }
  try {
    const message = signinEmail(signinLink(deps.publicUrl as string, token));
    await (deps.mailer as Mailer).send({ to: email, subject: message.subject, text: message.text });
  } catch {
    // Said plainly, because staff need to know to try again (see the known limit above).
    return { status: 503, body: { error: "delivery-unavailable" }, setNonce: nonce };
  }
  return answer;
}

/** Finish signing in with the token from the emailed link. */
export function deskSession(deps: DeskDeps, body: Record<string, unknown>): DeskResult {
  if (!deskAvailable(deps)) return UNAVAILABLE;
  const token = typeof body.token === "string" ? body.token : "";
  const who = deps.nonce ? readSignin(deps.runtime.secret, token, deps.nonce, deps.now) : null;
  if (!who || !isStaff(staffOn(deps), who)) return { status: 403, body: { error: "invalid-link" } };
  return { status: 200, body: { ok: true, staff: who }, setSession: sessionValue(deps.runtime.secret, who, deps.now) };
}

export function deskSignout(): DeskResult {
  return { status: 200, body: { ok: true }, setSession: null };
}

export async function deskOverview(deps: DeskDeps): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const overview = await deps.runtime.ledger.deskOverview({ now: deps.now });
  return { status: 200, body: { staff, ...overview } };
}

export async function deskCallback(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const ref = typeof body.ref === "string" && /^CB-\d{1,8}$/.test(body.ref) ? body.ref : null;
  const action = body.action === "take" || body.action === "done" || body.action === "reopen" ? body.action : null;
  if (!ref) return bad("ref");
  if (!action) return bad("action");
  const result = await deps.runtime.ledger.deskCallback({ ref, action, actor: staff, now: deps.now });
  return result.ok ? { status: 200, body: result } : { status: result.reason === "not-found" ? 404 : 400, body: { error: result.reason } };
}

export async function deskBlock(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const resourceId = typeof body.resourceId === "string" && /^[a-z0-9-]{1,60}$/.test(body.resourceId) ? body.resourceId : null;
  const start = typeof body.start === "number" && Number.isFinite(body.start) ? body.start : null;
  const end = typeof body.end === "number" && Number.isFinite(body.end) ? body.end : null;
  const note = typeof body.note === "string" ? body.note.replace(/[\r\n]+/g, " ").trim().slice(0, 200) : undefined;
  if (!resourceId) return bad("resourceId");
  if (start === null || end === null || end <= start) return bad("time");
  const result = await deps.runtime.ledger.deskBlock({ resourceId, start, end, note, actor: staff, now: deps.now });
  if (result.ok) return { status: 200, body: result };
  // A clash is an answer, not an error: the desk shows whom to phone first.
  return { status: result.reason === "has-booking" || result.reason === "held" ? 409 : 400, body: { error: result.reason, refs: result.refs ?? [] } };
}

export async function deskUnblock(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const id = typeof body.id === "string" && /^[A-Za-z0-9_-]{1,60}$/.test(body.id) ? body.id : null;
  if (!id) return bad("id");
  const result = await deps.runtime.ledger.deskUnblock({ id, actor: staff, now: deps.now });
  return result.ok ? { status: 200, body: { ok: true } } : { status: 404, body: { error: "not-found" } };
}

export async function deskClosure(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const date = typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null;
  if (!date) return bad("date");
  const reason = typeof body.reason === "string" ? body.reason.replace(/[\r\n]+/g, " ").trim().slice(0, 120) : undefined;
  const result = await deps.runtime.ledger.deskClosure({ date, reason, remove: body.remove === true, actor: staff, now: deps.now });
  return result.ok ? { status: 200, body: result } : { status: result.reason === "not-found" ? 404 : 400, body: { error: result.reason } };
}

// ---- what became of a call, and the funnel ------------------------------------

/** Calls whose time has passed, for marking. A database that cannot answer yet says so; it is not an error to hide. */
export async function deskPast(deps: DeskDeps): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const calls = await deps.runtime.ledger.deskPastCalls({ now: deps.now });
  return { status: 200, body: { now: deps.now, calls } };
}

export async function deskOutcome(deps: DeskDeps, body: Record<string, unknown>): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const ref = typeof body.ref === "string" && /^MM-\d{1,9}$/.test(body.ref) ? body.ref : null;
  const outcome = body.outcome === "held" || body.outcome === "missed" || body.outcome === "engaged" || body.outcome === "clear" ? body.outcome : null;
  if (!ref) return bad("ref");
  if (!outcome) return bad("outcome");
  const result = await deps.runtime.ledger.deskOutcome({ ref, outcome, actor: staff, now: deps.now });
  if (result.ok) return { status: 200, body: result };
  // "Not yet" and "cancelled" are answers the desk shows, not faults.
  return { status: result.reason === "not-found" ? 404 : result.reason === "invalid" ? 400 : 409, body: { error: result.reason } };
}

/** The funnel's counts. Served, like everything on the desk, only to a signed-in member of staff. */
export async function deskInsights(deps: DeskDeps): Promise<DeskResult> {
  const staff = staffOf(deps);
  if (!staff || !deps.runtime.ledger) return UNAUTHORIZED;
  const insights = await deps.runtime.ledger.deskInsights({ now: deps.now });
  return { status: 200, body: { ...insights } };
}
