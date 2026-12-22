import { createHmac } from "node:crypto";
import { FIRM } from "./config";
import type { Ledger } from "./ledger";

/**
 * Request limits for the public booking forms.
 *
 * Each write is counted before it runs, per action and per caller, in the
 * ledger, so every server instance sees the same count. A caller over the
 * limit gets a plain "slow down" answer with the phone numbers, and the
 * request is not carried out.
 *
 * What the limits are for:
 *   holds        one caller cannot hold every open time;
 *   verify       the code email cannot be aimed repeatedly at one address
 *                (whoever asks), nor sent in bulk by one caller;
 *   callbacks    the office is not flooded, by one caller or by many;
 *   manage       a caller cannot try references and tokens at speed.
 *
 * A caller is identified by a keyed hash of the address the request came
 * from, and an email by a keyed hash too. Nothing readable is stored.
 */

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface LimitRule {
  bucket: string;
  limit: number;
  windowSec: number;
}

/** A short keyed hash: stable for the same input, meaningless without the secret. */
export function tag(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex").slice(0, 24);
}

/** The caller, from the first address in X-Forwarded-For. The hosting platform sets that header itself. */
export function callerTag(secret: string, forwardedFor: string | null): string {
  const first = (forwardedFor ?? "").split(",")[0].trim().toLowerCase();
  return tag(secret, first || "unknown");
}

export function rulesFor(action: string, caller: string, secret: string, body: Record<string, unknown>): LimitRule[] {
  const c = `c:${caller}`;
  switch (action) {
    case "holds":
      return [{ bucket: `holds:${c}`, limit: 20, windowSec: 10 * MINUTE }];
    case "verify": {
      const rules: LimitRule[] = [{ bucket: `verify:${c}`, limit: 6, windowSec: 10 * MINUTE }];
      if (typeof body.email === "string" && body.email.trim()) {
        const to = `to:${tag(secret, body.email.trim().toLowerCase())}`;
        // Counted against the address, whoever asks: three codes in ten minutes, ten in a day.
        rules.push({ bucket: `verify:${to}`, limit: 3, windowSec: 10 * MINUTE }, { bucket: `verify-day:${to}`, limit: 10, windowSec: DAY });
      }
      return rules;
    }
    case "appointments":
      return [{ bucket: `book:${c}`, limit: 8, windowSec: HOUR }];
    case "change":
    case "cancel":
      return [{ bucket: `change:${c}`, limit: 12, windowSec: 10 * MINUTE }];
    case "callbacks":
      return [
        { bucket: `callbacks:${c}`, limit: 4, windowSec: HOUR },
        // Everyone together: a flood from many addresses still cannot bury the office.
        { bucket: "callbacks:all", limit: 40, windowSec: HOUR },
      ];
    case "manage":
      return [{ bucket: `manage:${c}`, limit: 30, windowSec: 10 * MINUTE }];
    case "desk-signin": {
      // The staff sign-in link: few per caller, and few per address whoever asks.
      const rules: LimitRule[] = [{ bucket: `desk-signin:${c}`, limit: 5, windowSec: 10 * MINUTE }];
      if (typeof body.email === "string" && body.email.trim()) {
        const to = `to:${tag(secret, body.email.trim().toLowerCase())}`;
        rules.push({ bucket: `desk-signin:${to}`, limit: 5, windowSec: 10 * MINUTE }, { bucket: `desk-signin-day:${to}`, limit: 20, windowSec: DAY });
      }
      return rules;
    }
    case "desk-session":
      return [{ bucket: `desk-session:${c}`, limit: 20, windowSec: 10 * MINUTE }];
    default:
      return [];
  }
}

export const SLOW_DOWN = {
  status: 429,
  body: {
    error: "slow-down",
    message: `Too many requests in a short time. Please wait a few minutes, or call the office at ${FIRM.phones.broward}.`,
    phones: FIRM.phones,
  },
} as const;

/**
 * Counts this request against every rule for its action. Returns the "slow
 * down" answer when any rule is exceeded, or null when the request may run.
 * Every rule is counted even after one fails, so a caller who is over one
 * limit keeps using up the others.
 */
export async function enforceLimits(input: {
  ledger: Ledger;
  secret: string;
  action: string;
  body: Record<string, unknown>;
  forwardedFor: string | null;
  now: number;
}): Promise<typeof SLOW_DOWN | null> {
  const rules = rulesFor(input.action, callerTag(input.secret, input.forwardedFor), input.secret, input.body);
  let allowed = true;
  for (const rule of rules) {
    const ok = await input.ledger.rateHit({ bucket: rule.bucket, limit: rule.limit, windowSec: rule.windowSec, now: input.now });
    if (!ok) allowed = false;
  }
  return allowed ? null : SLOW_DOWN;
}
