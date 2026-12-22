import { NextResponse } from "next/server";
import { resendMailer } from "@/lib/scheduler/delivery";
import { publicUrlFrom, sendDueNotices } from "@/lib/scheduler/notify";
import { officeEmailFrom, sendOfficeNotices } from "@/lib/scheduler/office";
import { getRuntime } from "@/lib/scheduler/runtime";
import { bearerMatches } from "@/lib/scheduler/tokens";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const noStore = { "cache-control": "no-store" };

/**
 * The timed sender. Vercel calls this on the schedule in vercel.json and adds
 * "Authorization: Bearer <CRON_SECRET>" when that setting exists. It sends
 * every notice that is due: reminders, and anything a first attempt could not
 * deliver.
 *
 * Without CRON_SECRET it does nothing at all, so a deployment that has not
 * been set up cannot be made to send mail by anyone who finds the address.
 * The answer is counts only: no references, names or addresses.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: true, skipped: "no-secret" }, { headers: noStore });
  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }
  const runtime = getRuntime();
  const mailer = resendMailer(process.env);
  if (runtime.mode !== "database" || !runtime.ledger || !mailer) {
    return NextResponse.json({ ok: true, skipped: "not-configured" }, { headers: noStore });
  }
  try {
    const now = Date.now();
    // The office first: a notice the first attempt could not deliver must not wait behind reminders.
    const to = officeEmailFrom(process.env);
    const office = to ? await sendOfficeNotices({ ledger: runtime.ledger, mailer, to, now }, { limit: 25 }) : null;
    const report = await sendDueNotices(
      { ledger: runtime.ledger, mailer, secret: runtime.secret, publicUrl: publicUrlFrom(process.env), now },
      { limit: 25 },
    );
    return NextResponse.json({ ok: true, ...report, office }, { headers: noStore });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503, headers: noStore });
  }
}
