import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getAvailability,
  postAppointment,
  postCallback,
  postCancel,
  postChange,
  postHold,
  postManage,
  postVerify,
} from "@/lib/scheduler/api";
import type { ApiResult, Ctx } from "@/lib/scheduler/api";
import { resendMailer, sendVerificationEmail } from "@/lib/scheduler/delivery";
import { enforceLimits } from "@/lib/scheduler/limits";
import { publicUrlFrom, sendDueNotices } from "@/lib/scheduler/notify";
import { officeEmailFrom, sendOfficeNotices } from "@/lib/scheduler/office";
import { getRuntime } from "@/lib/scheduler/runtime";
import type { Runtime } from "@/lib/scheduler/runtime";
import { newId } from "@/lib/scheduler/tokens";

export const dynamic = "force-dynamic";
// Room for the visitor's email and the office's notice to both leave before the answer.
export const maxDuration = 30;

const COOKIE = "ms_sched";

/** An anonymous browser session: it owns holds, nothing else. */
function sessionKey(): string {
  const jar = cookies();
  const existing = jar.get(COOKIE)?.value;
  if (existing && /^[a-f0-9]{32}$/.test(existing)) return existing;
  const fresh = newId();
  jar.set(COOKIE, fresh, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
  return fresh;
}

/** The longest a visitor waits on their own email. Past it, the notice is left to the timed sender. */
const SEND_NOW_LIMIT_MS = 6000;

/** Sends a booking's email as part of the request. Only on the real ledger with real delivery. */
function notifier(runtime: Runtime): Ctx["notify"] {
  const mailer = resendMailer(process.env);
  const ledger = runtime.ledger;
  if (runtime.mode !== "database" || !ledger || !mailer) return undefined;
  return async (ref) => {
    const work = sendDueNotices(
      { ledger, mailer, secret: runtime.secret, publicUrl: publicUrlFrom(process.env), now: Date.now() },
      { ref },
    ).catch(() => undefined);
    await Promise.race([work, new Promise((resolve) => setTimeout(resolve, SEND_NOW_LIMIT_MS))]);
  };
}

function context(): Ctx {
  const runtime = getRuntime();
  return {
    runtime,
    sessionKey: sessionKey(),
    now: Date.now(),
    sendCode: (email, code) => sendVerificationEmail(process.env, email, code),
    notify: notifier(runtime),
  };
}

const reply = (result: ApiResult) =>
  NextResponse.json(result.body, { status: result.status, headers: { "cache-control": "no-store" } });

const failure = () =>
  NextResponse.json(
    { error: "unavailable", message: "Something went wrong. Please call the office." },
    { status: 503, headers: { "cache-control": "no-store" } },
  );

export async function GET(_request: Request, { params }: { params: { action: string } }) {
  if (params.action !== "availability") return NextResponse.json({ error: "not-found" }, { status: 404 });
  try {
    return reply(await getAvailability(context()));
  } catch {
    return failure();
  }
}

const POST_HANDLERS: Record<string, (ctx: Ctx, body: Record<string, unknown>) => Promise<ApiResult>> = {
  holds: postHold,
  verify: postVerify,
  appointments: postAppointment,
  change: postChange,
  cancel: postCancel,
  callbacks: postCallback,
  manage: postManage,
};

/** The actions the office hears about: a call booked, moved or cancelled, and a callback request. */
const TELLS_OFFICE = new Set(["appointments", "change", "cancel", "callbacks"]);

/** The longest a visitor waits while the office's notice is sent. Past it, the timed sender delivers it. */
const TELL_OFFICE_LIMIT_MS = 4000;

/**
 * Emails the office about what just happened. The notice itself was already
 * stored with the change, so a failure here loses nothing: the timed sender
 * picks it up within minutes.
 */
async function tellOfficeNow(runtime: Runtime): Promise<void> {
  const mailer = resendMailer(process.env);
  const to = officeEmailFrom(process.env);
  const ledger = runtime.ledger;
  if (runtime.mode !== "database" || !ledger || !mailer || !to) return;
  const work = sendOfficeNotices({ ledger, mailer, to, now: Date.now() }, { limit: 5 }).catch(() => undefined);
  await Promise.race([work, new Promise((resolve) => setTimeout(resolve, TELL_OFFICE_LIMIT_MS))]);
}

// Only POST changes anything. A link opened by an email scanner (a GET) cannot move or cancel a booking.
export async function POST(request: Request, { params }: { params: { action: string } }) {
  const handler = POST_HANDLERS[params.action];
  if (!handler) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    const ctx = context();
    // Counted before anything runs. A caller over the limit is told to slow down and nothing is done.
    if (ctx.runtime.ledger) {
      const slow = await enforceLimits({
        ledger: ctx.runtime.ledger,
        secret: ctx.runtime.secret,
        action: params.action,
        body,
        forwardedFor: request.headers.get("x-forwarded-for"),
        now: ctx.now,
      });
      if (slow) return reply(slow);
    }
    const result = await handler(ctx, body);
    if (result.status === 200 && TELLS_OFFICE.has(params.action)) await tellOfficeNow(ctx.runtime);
    return reply(result);
  } catch {
    return failure();
  }
}
