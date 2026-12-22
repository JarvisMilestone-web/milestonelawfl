import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/**
 * Stateless signed tokens for the booking flow.
 *
 *  - A verification challenge proves the visitor received a code at the email
 *    they entered. It is bound to the email, the code, their session and an
 *    expiry, so it cannot be reused for another address or another session.
 *  - A manage token lets the holder of one booking reference move or cancel it.
 *
 * Both are HMAC-SHA256 over a server secret. Nothing here is stored.
 */

/** No 0/O or 1/I: codes are read from an email and typed by hand. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const CHALLENGE_TTL_MS = 10 * 60 * 1000;
export const MANAGE_TTL_MS = 45 * 24 * 60 * 60 * 1000;

export function newCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export const newId = (): string => randomBytes(16).toString("hex");

function sign(secret: string, parts: string[]): string {
  return createHmac("sha256", secret).update(parts.join("\n")).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function expiryOf(token: string, now: number): { exp: number; sig: string } | null {
  const [expText, sig] = token.split(".");
  const exp = Number(expText);
  if (!sig || !Number.isFinite(exp) || exp < now) return null;
  return { exp, sig };
}

const norm = (email: string) => email.trim().toLowerCase();
const normCode = (code: string) => code.trim().toUpperCase();

export function signChallenge(secret: string, email: string, code: string, sessionKey: string, now: number): string {
  const exp = now + CHALLENGE_TTL_MS;
  return `${exp}.${sign(secret, ["challenge", norm(email), normCode(code), sessionKey, String(exp)])}`;
}

export function checkChallenge(
  secret: string,
  token: string,
  email: string,
  code: string,
  sessionKey: string,
  now: number,
): boolean {
  const parsed = expiryOf(token, now);
  if (!parsed) return false;
  return safeEqual(parsed.sig, sign(secret, ["challenge", norm(email), normCode(code), sessionKey, String(parsed.exp)]));
}

/** Whether an Authorization header is exactly "Bearer <secret>". False when no secret is set. */
export function bearerMatches(header: string | null, secret: string | undefined): boolean {
  return Boolean(secret) && header !== null && safeEqual(header, `Bearer ${secret}`);
}

export function signManage(secret: string, ref: string, now: number): string {
  const exp = now + MANAGE_TTL_MS;
  return `${exp}.${sign(secret, ["manage", ref, String(exp)])}`;
}

export function checkManage(secret: string, token: string, ref: string, now: number): boolean {
  const parsed = expiryOf(token, now);
  if (!parsed) return false;
  return safeEqual(parsed.sig, sign(secret, ["manage", ref, String(parsed.exp)]));
}
