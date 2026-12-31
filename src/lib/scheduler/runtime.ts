import { randomBytes } from "node:crypto";
import { INITIAL_CALL, OFFICE } from "./config";
import { seedDemo } from "./demo-seed";
import { MemoryLedger } from "./ledger";
import type { Ledger } from "./ledger";
import { officeEmailFrom } from "./office";
import { SupabaseLedger } from "./supabase-ledger";

/**
 * Which ledger this deployment runs on.
 *
 *  database  The law firm's Supabase project. Needs SUPABASE_URL,
 *            SUPABASE_SERVICE_ROLE_KEY and SCHEDULER_SECRET.
 *  demo      An in-memory ledger that forgets everything on restart. Used in
 *            local development, or on a deployment that sets SCHEDULER_DEMO=1.
 *            With SCHEDULER_DEMO_SEED=1 it starts with fictional past calls,
 *            so the desk's outcome marking and the funnel can be tried.
 *  closed    A production build without database settings. Online booking is
 *            off; the page shows the office numbers. This is the safe default.
 */
export type Mode = "database" | "demo" | "closed";

export interface Runtime {
  mode: Mode;
  ledger: Ledger | null;
  secret: string;
  /** Whether a verification code can actually reach the visitor's inbox. */
  canDeliverEmail: boolean;
  /** Whether the office is emailed about a booking or a callback request. */
  canTellOffice: boolean;
}

const store = globalThis as unknown as { __msDemoLedger?: MemoryLedger; __msDemoSecret?: string };

export function getRuntime(env: Record<string, string | undefined> = process.env): Runtime {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SCHEDULER_SECRET: secret } = env;
  if (url && key && secret) {
    const canDeliverEmail = Boolean(env.RESEND_API_KEY && env.SCHEDULER_FROM_EMAIL);
    return {
      mode: "database",
      ledger: new SupabaseLedger(url, key),
      secret,
      canDeliverEmail,
      canTellOffice: canDeliverEmail && officeEmailFrom(env) !== null,
    };
  }
  if (env.NODE_ENV !== "production" || env.SCHEDULER_DEMO === "1") {
    if (!store.__msDemoLedger) {
      store.__msDemoLedger = new MemoryLedger(OFFICE, [INITIAL_CALL]);
      // Fictional past calls, for the demonstration only. The real ledger above never passes through here.
      if (env.SCHEDULER_DEMO_SEED === "1") seedDemo(store.__msDemoLedger, Date.now());
    }
    store.__msDemoSecret ??= randomBytes(32).toString("hex");
    return { mode: "demo", ledger: store.__msDemoLedger, secret: secret ?? store.__msDemoSecret, canDeliverEmail: false, canTellOffice: false };
  }
  return { mode: "closed", ledger: null, secret: "", canDeliverEmail: false, canTellOffice: false };
}

/**
 * Online booking is open only when a visitor can be verified end to end and
 * the office will hear about the call. A booking nobody at the firm is told
 * about is worse than no booking.
 */
export function canBook(runtime: Runtime): boolean {
  return runtime.mode === "demo" || (runtime.mode === "database" && runtime.canDeliverEmail && runtime.canTellOffice);
}

/** A callback request is taken only where the office will be told about it. */
export function canTakeCallbacks(runtime: Runtime): boolean {
  return runtime.mode === "demo" || (runtime.mode === "database" && runtime.canTellOffice);
}
