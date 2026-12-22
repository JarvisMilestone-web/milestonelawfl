import { INITIAL_CALL, OFFICE } from "./config";
import type { Mailer } from "./delivery";
import type { Ledger, OfficeNotice } from "./ledger";
import type { Language, Topic } from "./types";

/**
 * Telling the office.
 *
 * Every call booked, moved or cancelled, and every callback request, leaves a
 * notice in the ledger in the same step as the change. This takes those
 * notices and emails each one to the firm's intake address, so nothing waits
 * unseen in a database.
 *
 * It runs right after a visitor's action and again on the timer, which is what
 * retries a notice the first attempt could not deliver. A notice is written
 * from its own stored snapshot and never from the clock, so a retry is the
 * same message with the same idempotency key and is delivered once.
 *
 * These emails go to staff and carry a name and a phone number. They are plain
 * text and say only what the visitor entered: a broad topic, never the facts
 * of a matter, because the site does not collect any.
 */

type Env = Record<string, string | undefined>;

const TOPICS: Record<Topic, string> = {
  "wills-trusts": "Wills and trusts",
  "real-estate": "Real estate",
  "deed-review": "Deed review",
  "help-me-choose": "Not sure yet",
};

const LANGUAGES: Record<Language, string> = { en: "English", es: "Spanish", ru: "Russian", uk: "Ukrainian" };

/** The firm's intake address, or null when it is missing or not an address. */
export function officeEmailFrom(env: Env): string | null {
  const raw = env.SCHEDULER_OFFICE_EMAIL?.trim();
  return raw && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(raw) ? raw : null;
}

const clean = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

function when(ms: number, long = true): string {
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: OFFICE.timeZone,
    weekday: long ? "long" : "short",
    month: long ? "long" : "short",
    day: "numeric",
    ...(long ? { year: "numeric" } : {}),
  }).format(ms);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: OFFICE.timeZone, hour: "numeric", minute: "2-digit" }).format(ms);
  return clean(long ? `${date} at ${time} Eastern` : `${date}, ${time}`);
}

/** One header line. Anything a visitor typed is kept to a single line. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

export function renderOfficeNotice(notice: OfficeNotice): { subject: string; text: string } {
  const name = oneLine([notice.firstName, notice.lastName].filter(Boolean).join(" "));
  const row = (label: string, value: string) => `${`${label}:`.padEnd(11)}${value}`;
  const rows: string[] = [row("Reference", notice.ref)];

  let subject: string;
  let lead: string;
  if (notice.kind === "callback") {
    subject = `Callback requested · ${notice.ref} · ${name}`;
    lead = "Someone asked on the website for the office to call them back. This is not an appointment.";
  } else {
    const at = notice.start ?? 0;
    if (notice.kind === "booked") {
      subject = `New call booked · ${notice.ref} · ${when(at, false)}`;
      lead = `A free ${INITIAL_CALL.durationMin}-minute call was booked on the website. An attorney calls the number below at that time.`;
      rows.push(row("When", when(at)));
    } else if (notice.kind === "moved") {
      subject = `Call moved · ${notice.ref} · now ${when(at, false)}`;
      lead = "The visitor moved their call on the website. The earlier time is free again.";
      rows.push(row("New time", when(at)));
      if (notice.priorStart) rows.push(row("Was", when(notice.priorStart)));
    } else {
      subject = `Call cancelled · ${notice.ref} · was ${when(at, false)}`;
      lead = "The visitor cancelled their call on the website. The time is free again.";
      rows.push(row("Was", when(at)));
    }
  }

  rows.push(row("Name", name), row("Phone", oneLine(notice.phone)));
  if (notice.email) rows.push(row("Email", oneLine(notice.email)));
  rows.push(row("About", TOPICS[notice.topic] ?? notice.topic), row("Language", LANGUAGES[notice.language] ?? notice.language));

  const text = [
    lead,
    "",
    ...rows,
    "",
    "The website asked for a broad topic only. No facts of the matter were collected, and the visitor was told that this does not create an attorney-client relationship.",
    "",
    "Sent by the scheduler on the firm's website.",
  ].join("\n");
  return { subject: oneLine(subject), text };
}

export interface OfficeReport {
  taken: number;
  sent: number;
  retry: number;
  failed: number;
}

export async function sendOfficeNotices(
  deps: { ledger: Ledger; mailer: Mailer; to: string; now: number },
  options: { limit?: number } = {},
): Promise<OfficeReport> {
  const report: OfficeReport = { taken: 0, sent: 0, retry: 0, failed: 0 };
  const notices = await deps.ledger.claimOfficeNotices({ now: deps.now, limit: options.limit });
  report.taken = notices.length;
  for (const notice of notices) {
    let ok = false;
    let detail: string | undefined;
    try {
      const { subject, text } = renderOfficeNotice(notice);
      await deps.mailer.send({ to: deps.to, subject, text, idempotencyKey: `office-${notice.id}` });
      ok = true;
    } catch (error) {
      // Stored on the notice, so it must never carry a name, a number or a message body.
      detail = error instanceof Error && /^Email delivery/.test(error.message) ? error.message : "send-error";
    }
    const status = await deps.ledger.finishOfficeNotice({ id: notice.id, ok, detail, now: deps.now });
    if (status === "sent") report.sent += 1;
    else if (status === "retry") report.retry += 1;
    else if (status === "failed") report.failed += 1;
  }
  return report;
}
