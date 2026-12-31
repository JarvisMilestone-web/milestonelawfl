import { FIRM, INITIAL_CALL, OFFERED_LANGUAGES, OFFICE, TEXT_REMINDERS_ENABLED } from "./config";
import { canBook, canTakeCallbacks } from "./runtime";
import type { Runtime } from "./runtime";
import { dateKey } from "./time";
import { checkChallenge, checkManage, newCode, signChallenge, signManage } from "./tokens";
import type { Contact, Language, Topic } from "./types";

/**
 * The booking API, independent of Next.js so it can be tested directly.
 * Each handler takes the parsed request body and returns a status and a body.
 *
 * What is collected is deliberately small: contact details, a broad topic and
 * a preferred language. There is no free-text field and no upload. Booking a
 * call does not engage the firm.
 */

export const PHONES = FIRM.phones;

export interface Ctx {
  runtime: Runtime;
  sessionKey: string;
  now: number;
  /** Delivers a verification code. Throws when it cannot. */
  sendCode?: (email: string, code: string, language: Language) => Promise<void>;
  /** Sends one booking's due notices now. Absent where nothing can be delivered. */
  notify?: (ref: string) => Promise<void>;
}

export interface ApiResult {
  status: number;
  body: Record<string, unknown>;
}

const LANGUAGES: readonly Language[] = OFFERED_LANGUAGES;
const TOPICS: readonly Topic[] = ["wills-trusts", "real-estate", "deed-review", "help-me-choose"];

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
};
const language = (v: unknown): Language | null => (LANGUAGES.includes(v as Language) ? (v as Language) : null);
const topic = (v: unknown): Topic | null => (TOPICS.includes(v as Topic) ? (v as Topic) : null);
const email = (v: unknown): string | null => {
  const t = text(v, 254);
  return t && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? t : null;
};
const phone = (v: unknown): string | null => {
  const t = text(v, 40);
  if (!t) return null;
  const digits = t.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15 ? t : null;
};

const closed = (): ApiResult => ({
  status: 503,
  body: { error: "closed", message: "Online booking is not available right now. Please call the office.", phones: PHONES },
});
const bad = (field: string): ApiResult => ({ status: 400, body: { error: "invalid", field } });

/**
 * Send this booking's email straight away. The booking is already recorded by
 * the time this runs, so a delivery problem never changes the visitor's
 * answer: the notice stays queued and the timed sender tries again.
 */
async function sendNow(ctx: Ctx, ref: string): Promise<void> {
  if (!ctx.notify) return;
  try {
    await ctx.notify(ref);
  } catch {
    /* still queued */
  }
}

export async function getAvailability(ctx: Ctx): Promise<ApiResult> {
  const { runtime } = ctx;
  const base = {
    mode: runtime.mode,
    canBook: canBook(runtime),
    /** Whether a callback request will be taken and the office told. */
    callbacks: canTakeCallbacks(runtime),
    timeZone: OFFICE.timeZone,
    durationMin: INITIAL_CALL.durationMin,
    phones: PHONES,
    /** Whether the page may offer a reminder by text. */
    textReminders: TEXT_REMINDERS_ENABLED,
  };
  if (!runtime.ledger || !canBook(runtime)) return { status: 200, body: { ...base, days: [] } };
  const slots = await runtime.ledger.availability(INITIAL_CALL.id, ctx.now);
  const days = new Map<string, number[]>();
  for (const slot of slots) {
    const key = dateKey(slot.start, OFFICE.timeZone);
    const list = days.get(key) ?? [];
    list.push(slot.start);
    days.set(key, list);
  }
  // Minimal by design: start instants only. No attorney names, no reasons a time is closed.
  return { status: 200, body: { ...base, days: Array.from(days, ([key, starts]) => ({ key, slots: starts })) } };
}

export async function postHold(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  if (!ctx.runtime.ledger || !canBook(ctx.runtime)) return closed();
  const start = typeof body.start === "number" && Number.isFinite(body.start) ? body.start : null;
  if (start === null) return bad("start");
  const result = await ctx.runtime.ledger.placeHold({ serviceId: INITIAL_CALL.id, start, sessionKey: ctx.sessionKey, now: ctx.now });
  if (result.ok) {
    // A new booking says which topic it is about; moving a booked call does not, and is not a new start.
    const about = topic(body.topic);
    if (about) {
      try {
        await ctx.runtime.ledger.bookingStarted({ sessionKey: ctx.sessionKey, topic: about, now: ctx.now });
      } catch {
        /* a count for the firm's own funnel: it never stops a visitor holding a time */
      }
    }
    return { status: 200, body: { ok: true, holdId: result.holdId, start: result.start, expiresAt: result.expiresAt } };
  }
  return { status: 409, body: { ok: false, reason: result.reason, alternatives: result.alternatives } };
}

export async function postVerify(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  const { runtime } = ctx;
  if (!runtime.ledger || !canBook(runtime)) return closed();
  const to = email(body.email);
  if (!to) return bad("email");
  const code = newCode();
  const challenge = signChallenge(runtime.secret, to, code, ctx.sessionKey, ctx.now);
  if (runtime.mode === "demo") {
    // Nothing is sent in the demo; the code is shown on the page instead.
    return { status: 200, body: { challenge, demoCode: code } };
  }
  try {
    if (!ctx.sendCode) throw new Error("no delivery");
    await ctx.sendCode(to, code, language(body.language) ?? "en");
  } catch {
    return { status: 503, body: { error: "delivery-unavailable", message: "We could not send your code. Please call the office.", phones: PHONES } };
  }
  return { status: 200, body: { challenge } };
}

export async function postAppointment(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  const { runtime } = ctx;
  if (!runtime.ledger || !canBook(runtime)) return closed();
  const holdId = text(body.holdId, 80);
  const key = text(body.idempotencyKey, 80);
  const firstName = text(body.firstName, 80);
  const lastName = text(body.lastName, 80);
  const tel = phone(body.phone);
  const mail = email(body.email);
  const lang = language(body.language);
  const about = topic(body.topic);
  if (!holdId) return bad("holdId");
  if (!key) return bad("idempotencyKey");
  if (!firstName) return bad("firstName");
  if (!lastName) return bad("lastName");
  if (!tel) return bad("phone");
  if (!mail) return bad("email");
  if (!lang) return bad("language");
  if (!about) return bad("topic");
  if (body.understood !== true) return bad("understood");
  const code = text(body.code, 12);
  const challenge = text(body.challenge, 200);
  if (!code || !challenge || !checkChallenge(runtime.secret, challenge, mail, code, ctx.sessionKey, ctx.now)) {
    return { status: 400, body: { error: "bad-code", message: "That code did not match or has expired." } };
  }
  const contact: Contact = {
    firstName,
    lastName,
    phone: tel,
    email: mail,
    language: lang,
    topic: about,
    // Consent to a text is recorded only where a text can actually be sent.
    smsConsent: TEXT_REMINDERS_ENABLED && body.smsConsent === true,
    verifiedChannel: "email",
  };
  const result = await runtime.ledger.confirm({ holdId, sessionKey: ctx.sessionKey, contact, idempotencyKey: key, now: ctx.now });
  if (result.status === "confirmed") {
    await sendNow(ctx, result.ref);
    return {
      status: 200,
      body: {
        status: "confirmed",
        ref: result.ref,
        version: result.version,
        start: result.start,
        manageToken: signManage(runtime.secret, result.ref, ctx.now),
      },
    };
  }
  return { status: result.status === "not-owner" ? 403 : 409, body: { status: result.status } };
}

function manageInputs(ctx: Ctx, body: Record<string, unknown>) {
  const ref = text(body.ref, 40);
  const key = text(body.idempotencyKey, 80);
  const token = text(body.manageToken, 200);
  const version = typeof body.version === "number" && Number.isInteger(body.version) ? body.version : null;
  if (!ref || !key || !token || version === null) return null;
  if (!checkManage(ctx.runtime.secret, token, ref, ctx.now)) return "forbidden" as const;
  return { ref, key, version };
}

export async function postChange(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  if (!ctx.runtime.ledger || !canBook(ctx.runtime)) return closed();
  const input = manageInputs(ctx, body);
  const holdId = text(body.holdId, 80);
  if (!input || !holdId) return bad("request");
  if (input === "forbidden") return { status: 403, body: { error: "forbidden" } };
  const result = await ctx.runtime.ledger.reschedule({
    ref: input.ref,
    expectedVersion: input.version,
    holdId,
    sessionKey: ctx.sessionKey,
    idempotencyKey: input.key,
    now: ctx.now,
  });
  if (result.status === "moved") {
    await sendNow(ctx, result.ref);
    return { status: 200, body: { status: "moved", ref: result.ref, version: result.version, start: result.start } };
  }
  // Any other outcome means nothing changed: the original time is still booked.
  return { status: result.status === "not-found" ? 404 : 409, body: { status: result.status } };
}

export async function postCancel(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  if (!ctx.runtime.ledger) return closed();
  const input = manageInputs(ctx, body);
  if (!input) return bad("request");
  if (input === "forbidden") return { status: 403, body: { error: "forbidden" } };
  const result = await ctx.runtime.ledger.cancel({ ref: input.ref, expectedVersion: input.version, idempotencyKey: input.key, now: ctx.now });
  if (result.status === "cancelled") {
    await sendNow(ctx, result.ref);
    return { status: 200, body: { status: "cancelled", ref: result.ref, version: result.version } };
  }
  return { status: result.status === "not-found" ? 404 : 409, body: { status: result.status } };
}

/**
 * Opens a booking from the link in its email. The token proves the reader
 * holds that email; the answer is the time, status and version, and no
 * contact details.
 */
export async function postManage(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  if (!ctx.runtime.ledger) return closed();
  const ref = text(body.ref, 40);
  const token = text(body.manageToken, 200);
  if (!ref || !token) return bad("request");
  if (!checkManage(ctx.runtime.secret, token, ref, ctx.now)) return { status: 403, body: { error: "forbidden" } };
  const found = await ctx.runtime.ledger.lookup(ref);
  if (!found) return { status: 404, body: { error: "not-found" } };
  return { status: 200, body: { ref: found.ref, status: found.status, version: found.version, start: found.start } };
}

export async function postCallback(ctx: Ctx, body: Record<string, unknown>): Promise<ApiResult> {
  // A request the office would never hear about is not taken at all.
  if (!ctx.runtime.ledger || !canTakeCallbacks(ctx.runtime)) return closed();
  const firstName = text(body.firstName, 80);
  const tel = phone(body.phone);
  const lang = language(body.language);
  const about = topic(body.topic);
  const key = text(body.idempotencyKey, 80);
  if (!firstName) return bad("firstName");
  if (!tel) return bad("phone");
  if (!lang) return bad("language");
  if (!about) return bad("topic");
  if (!key) return bad("idempotencyKey");
  try {
    const { ref } = await ctx.runtime.ledger.requestCallback({ firstName, phone: tel, language: lang, topic: about, idempotencyKey: key, now: ctx.now });
    return { status: 200, body: { ref } };
  } catch {
    // Never acknowledge a request that was not durably stored.
    return { status: 503, body: { error: "callback-unavailable", message: "We could not record your request. Please call the office.", phones: PHONES } };
  }
}
