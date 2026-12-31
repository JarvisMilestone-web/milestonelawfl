import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { resendMailer } from "@/lib/scheduler/delivery";
import {
  deskBlock,
  deskCallback,
  deskClosure,
  deskInsights,
  deskOutcome,
  deskOverview,
  deskPast,
  deskSession,
  deskSignin,
  deskSignout,
  deskStatus,
  deskUnblock,
} from "@/lib/scheduler/desk";
import type { DeskDeps, DeskResult } from "@/lib/scheduler/desk";
import { SESSION_TTL_MS } from "@/lib/scheduler/desk-auth";
import { enforceLimits } from "@/lib/scheduler/limits";
import { publicUrlFrom } from "@/lib/scheduler/notify";
import { getRuntime } from "@/lib/scheduler/runtime";
import { newId } from "@/lib/scheduler/tokens";

export const dynamic = "force-dynamic";

/**
 * The staff desk's endpoints. Everything except asking for a sign-in link and
 * finishing sign-in needs the signed session cookie; the handlers in
 * lib/scheduler/desk.ts check it, and the staff list, on every call.
 *
 * Both cookies are HttpOnly and SameSite=Strict, so a page on another site
 * can neither read them nor make a signed-in request with them. A POST from
 * another origin is refused outright as well.
 */

const NONCE = "ms_desk_n";
const SESSION = "ms_desk";
const noStore = { "cache-control": "no-store" };
const secure = process.env.NODE_ENV === "production";

function deps(): DeskDeps {
  const jar = cookies();
  return {
    runtime: getRuntime(),
    env: process.env,
    now: Date.now(),
    nonce: jar.get(NONCE)?.value ?? null,
    session: jar.get(SESSION)?.value,
    mailer: resendMailer(process.env),
    publicUrl: publicUrlFrom(process.env),
    newNonce: newId,
  };
}

function reply(result: DeskResult) {
  const response = NextResponse.json(result.body, { status: result.status, headers: noStore });
  const base = { httpOnly: true, sameSite: "strict" as const, secure, path: "/" };
  if (result.setNonce) response.cookies.set(NONCE, result.setNonce, { ...base, maxAge: 60 * 60 });
  if (result.setSession) response.cookies.set(SESSION, result.setSession, { ...base, maxAge: SESSION_TTL_MS / 1000 });
  if (result.setSession === null) response.cookies.set(SESSION, "", { ...base, maxAge: 0 });
  return response;
}

const failure = () => NextResponse.json({ error: "unavailable" }, { status: 503, headers: noStore });

/** A POST must come from this site's own pages. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // not a browser cross-site request
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function GET(_request: Request, { params }: { params: { action: string } }) {
  try {
    if (params.action === "status") return reply(deskStatus(deps()));
    if (params.action === "overview") return reply(await deskOverview(deps()));
    if (params.action === "past") return reply(await deskPast(deps()));
    if (params.action === "insights") return reply(await deskInsights(deps()));
    return NextResponse.json({ error: "not-found" }, { status: 404, headers: noStore });
  } catch {
    return failure();
  }
}

const ACTIONS: Record<string, (d: DeskDeps, body: Record<string, unknown>) => Promise<DeskResult> | DeskResult> = {
  signin: deskSignin,
  session: deskSession,
  signout: () => deskSignout(),
  callback: deskCallback,
  block: deskBlock,
  unblock: deskUnblock,
  closure: deskClosure,
  outcome: deskOutcome,
};

/** The two steps anyone can reach are counted, so the form cannot be used to send link after link. */
const LIMITED: Record<string, string> = { signin: "desk-signin", session: "desk-session" };

export async function POST(request: Request, { params }: { params: { action: string } }) {
  const handler = ACTIONS[params.action];
  if (!handler) return NextResponse.json({ error: "not-found" }, { status: 404, headers: noStore });
  if (!sameOrigin(request)) return NextResponse.json({ error: "forbidden" }, { status: 403, headers: noStore });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid" }, { status: 400, headers: noStore });
  try {
    const d = deps();
    const limited = LIMITED[params.action];
    if (limited && d.runtime.ledger) {
      const slow = await enforceLimits({
        ledger: d.runtime.ledger,
        secret: d.runtime.secret,
        action: limited,
        body,
        forwardedFor: request.headers.get("x-forwarded-for"),
        now: d.now,
      });
      if (slow) return NextResponse.json(slow.body, { status: slow.status, headers: noStore });
    }
    return reply(await handler(d, body));
  } catch {
    return failure();
  }
}
