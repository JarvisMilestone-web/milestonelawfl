import type { Mailer } from "./delivery";
import { renderNotice } from "./emails";
import type { Ledger, OutboundNotice } from "./ledger";
import { signManage } from "./tokens";

/**
 * The sender: takes due notices from the ledger, writes each email and hands
 * it to the mailer, then records what happened.
 *
 * It is called from two places. Right after a booking is confirmed, moved or
 * cancelled, for that one reference, so the visitor's email leaves at once.
 * And on a timer, for everything due, which is what sends reminders and picks
 * up anything the first attempt could not deliver.
 *
 * What makes a retry safe: the ledger leases a job to one sender at a time,
 * and each message is stamped from the moment its job was queued, not from
 * the clock. A second attempt is therefore the same request with the same
 * idempotency key, and the provider delivers it once.
 *
 * Text messages are not built yet. A reminder queued for a text is sent by
 * email instead, to the address the visitor verified.
 */

export interface SendDeps {
  ledger: Ledger;
  mailer: Mailer;
  /** Signs the manage link. */
  secret: string;
  /** The site's public address, e.g. https://example.com. Null: emails give the phone numbers only. */
  publicUrl: string | null;
  now: number;
}

export interface SendReport {
  taken: number;
  sent: number;
  retry: number;
  failed: number;
  /** Withdrawn while being sent, because the booking changed. */
  withdrawn: number;
}

/**
 * The public address without a trailing slash, or null when there is none.
 *
 * SCHEDULER_PUBLIC_URL wins when it is set. Otherwise the address is the
 * project's production domain, which Vercel supplies to every deployment: the
 * vercel.app address today, and the firm's own domain once it is attached.
 * So emailed links follow the domain without a setting to remember.
 */
export function publicUrlFrom(env: Record<string, string | undefined>): string | null {
  const raw = env.SCHEDULER_PUBLIC_URL?.trim();
  if (raw) return /^https?:\/\/[^\s/]+/i.test(raw) ? raw.replace(/\/+$/, "") : null;
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host && /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
}

/**
 * The link an email carries. The token rides in the fragment, which a browser
 * never sends to a server, so it stays out of access logs and referrers. A
 * reference has no dot, so the first dot separates it from the token.
 */
export function manageLink(publicUrl: string, ref: string, token: string): string {
  return `${publicUrl}/schedule/#manage=${ref}.${token}`;
}

function messageFor(deps: SendDeps, notice: OutboundNotice) {
  const { publicUrl } = deps;
  const rendered = renderNotice({
    kind: notice.kind,
    version: notice.version,
    ref: notice.ref,
    start: notice.start,
    durationMin: notice.durationMin,
    firstName: notice.firstName,
    language: notice.language,
    manageUrl: publicUrl ? manageLink(publicUrl, notice.ref, signManage(deps.secret, notice.ref, notice.queuedAt)) : null,
    scheduleUrl: publicUrl ? `${publicUrl}/schedule/` : null,
    now: notice.queuedAt,
  });
  return {
    to: notice.email,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    idempotencyKey: `notice-${notice.jobId}`,
    attachments: rendered.ics ? [{ filename: "call.ics", content: rendered.ics }] : undefined,
  };
}

export async function sendDueNotices(deps: SendDeps, options: { ref?: string; limit?: number } = {}): Promise<SendReport> {
  const report: SendReport = { taken: 0, sent: 0, retry: 0, failed: 0, withdrawn: 0 };
  const notices = await deps.ledger.claimJobs({ now: deps.now, limit: options.limit, ref: options.ref });
  report.taken = notices.length;
  for (const notice of notices) {
    let ok = false;
    let detail: string | undefined;
    try {
      const { id } = await deps.mailer.send(messageFor(deps, notice));
      ok = true;
      detail = id ?? undefined;
    } catch (error) {
      // The mailer's errors carry a status and no personal data; anything else is reduced to its name.
      detail = error instanceof Error && /^Email delivery/.test(error.message) ? error.message : "send-error";
    }
    const status = await deps.ledger.finishJob({ jobId: notice.jobId, ok, detail, now: deps.now });
    if (status === "sent") report.sent += 1;
    else if (status === "retry") report.retry += 1;
    else if (status === "failed") report.failed += 1;
    else report.withdrawn += 1;
  }
  return report;
}
