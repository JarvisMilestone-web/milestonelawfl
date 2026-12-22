import { randomBytes } from "node:crypto";
import { INITIAL_CALL, OFFICE } from "./config";
import { MemoryLedger } from "./ledger";
import type { Ledger } from "./ledger";
import { SupabaseLedger } from "./supabase-ledger";

/**
 * Which ledger this deployment runs on.
 *
 *  database  The law firm's Supabase project. Needs SUPABASE_URL,
 *            SUPABASE_SERVICE_ROLE_KEY and SCHEDULER_SECRET.
 *  demo      An in-memory ledger that forgets everything on restart. Used in
 *            local development, or on a deployment that sets SCHEDULER_DEMO=1.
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
}

const store = globalThis as unknown as { __msDemoLedger?: MemoryLedger; __msDemoSecret?: string };

export function getRuntime(env: Record<string, string | undefined> = process.env): Runtime {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, SCHEDULER_SECRET: secret } = env;
  if (url && key && secret) {
    return {
      mode: "database",
      ledger: new SupabaseLedger(url, key),
      secret,
      canDeliverEmail: Boolean(env.RESEND_API_KEY && env.SCHEDULER_FROM_EMAIL),
    };
  }
  if (env.NODE_ENV !== "production" || env.SCHEDULER_DEMO === "1") {
    store.__msDemoLedger ??= new MemoryLedger(OFFICE, [INITIAL_CALL]);
    store.__msDemoSecret ??= randomBytes(32).toString("hex");
    return { mode: "demo", ledger: store.__msDemoLedger, secret: secret ?? store.__msDemoSecret, canDeliverEmail: false };
  }
  return { mode: "closed", ledger: null, secret: "", canDeliverEmail: false };
}

/** Online booking is open only when a visitor can be verified end to end. */
export function canBook(runtime: Runtime): boolean {
  return runtime.mode === "demo" || (runtime.mode === "database" && runtime.canDeliverEmail);
}
