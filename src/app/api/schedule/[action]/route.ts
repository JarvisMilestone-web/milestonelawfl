import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getAvailability,
  postAppointment,
  postCallback,
  postCancel,
  postChange,
  postHold,
  postVerify,
} from "@/lib/scheduler/api";
import type { ApiResult, Ctx } from "@/lib/scheduler/api";
import { sendVerificationEmail } from "@/lib/scheduler/delivery";
import { getRuntime } from "@/lib/scheduler/runtime";
import { newId } from "@/lib/scheduler/tokens";

export const dynamic = "force-dynamic";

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

function context(): Ctx {
  return {
    runtime: getRuntime(),
    sessionKey: sessionKey(),
    now: Date.now(),
    sendCode: (email, code) => sendVerificationEmail(process.env, email, code),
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
};

// Only POST changes anything. A link opened by an email scanner (a GET) cannot move or cancel a booking.
export async function POST(request: Request, { params }: { params: { action: string } }) {
  const handler = POST_HANDLERS[params.action];
  if (!handler) return NextResponse.json({ error: "not-found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    return reply(await handler(context(), body));
  } catch {
    return failure();
  }
}
