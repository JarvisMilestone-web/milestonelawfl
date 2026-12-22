import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Who may open the staff desk, and how they prove it.
 *
 * There are no staff passwords. A member of staff types their work address;
 * if it is on the staff list, a sign-in link is emailed to it. The link works
 * for fifteen minutes and only in the browser that asked for it: the request
 * leaves a random value in a cookie, and the link is signed over that value.
 * A link forwarded to someone else, or opened by a mail scanner, opens nothing.
 *
 * Signing in sets a session cookie that lasts twelve hours. Both the link and
 * the session are HMACs over the server secret; nothing is stored. Every
 * request checks the staff list again, so removing an address locks it out at
 * once.
 */

type Env = Record<string, string | undefined>;

export const SIGNIN_TTL_MS = 15 * 60 * 1000;
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/** The only address that can sign in to the demonstration desk on a developer's machine. */
export const DEMO_STAFF = "staff@example.com";

const norm = (email: string) => email.trim().toLowerCase();
const isAddress = (s: string) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s);
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString("utf8");

function sign(secret: string, parts: string[]): string {
  return createHmac("sha256", secret).update(parts.join("\n")).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * The staff list. SCHEDULER_STAFF_EMAILS, separated by commas or spaces, when
 * it is set; otherwise the office inbox, which already receives every booking.
 */
export function staffList(env: Env): string[] {
  const raw = env.SCHEDULER_STAFF_EMAILS?.trim() || env.SCHEDULER_OFFICE_EMAIL?.trim() || "";
  const list = raw
    .split(/[\s,;]+/)
    .map(norm)
    .filter(isAddress);
  return Array.from(new Set(list));
}

export function isStaff(list: readonly string[], email: string): boolean {
  return list.includes(norm(email));
}

/** The token a sign-in link carries: who it is for, when it lapses, and a signature bound to the asking browser. */
export function signinToken(secret: string, email: string, nonce: string, now: number): string {
  const who = norm(email);
  const exp = now + SIGNIN_TTL_MS;
  return `${b64(who)}.${exp}.${sign(secret, ["desk-signin", who, nonce, String(exp)])}`;
}

/** The address a sign-in token is good for, or null. It is good only with the nonce it was made for. */
export function readSignin(secret: string, token: string, nonce: string, now: number): string | null {
  return read(secret, token, now, (who, exp) => ["desk-signin", who, nonce, exp]);
}

export function sessionValue(secret: string, email: string, now: number): string {
  const who = norm(email);
  const exp = now + SESSION_TTL_MS;
  return `${b64(who)}.${exp}.${sign(secret, ["desk-session", who, String(exp)])}`;
}

/** The signed-in address, or null when the cookie is missing, forged or lapsed. */
export function readSession(secret: string, value: string | undefined, now: number): string | null {
  return value ? read(secret, value, now, (who, exp) => ["desk-session", who, exp]) : null;
}

function read(secret: string, token: string, now: number, parts: (who: string, exp: string) => string[]): string | null {
  if (!secret) return null;
  const [whoPart, expText, sig, extra] = token.split(".");
  if (!whoPart || !expText || !sig || extra !== undefined) return null;
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp < now) return null;
  let who: string;
  try {
    who = unb64(whoPart);
  } catch {
    return null;
  }
  if (!isAddress(who) || who !== norm(who)) return null;
  return safeEqual(sig, sign(secret, parts(who, expText))) ? who : null;
}

/** The link that is emailed. The token rides in the fragment, which is never sent to a server or kept in a log. */
export function signinLink(publicUrl: string, token: string): string {
  return `${publicUrl}/desk/#signin=${token}`;
}

export function signinEmail(link: string): { subject: string; text: string } {
  return {
    subject: "Your sign-in link for the staff desk",
    text: [
      "Open this link to sign in to the staff desk:",
      "",
      link,
      "",
      "It works for 15 minutes, and only in the browser where you asked for it.",
      "If you did not ask for it, ignore this email. Nobody can use the link from another device.",
    ].join("\n"),
  };
}
