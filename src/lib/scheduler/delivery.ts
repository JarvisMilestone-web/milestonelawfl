/**
 * Email delivery through Resend.
 *
 * NOT YET EXERCISED AGAINST THE PROVIDER: no key exists in this project yet.
 * The request shape follows Resend's "Send Email" reference (POST /emails,
 * an Idempotency-Key header, attachments as base64 content with a filename).
 * Send one real message with a test key before launch.
 *
 * An error from here carries the HTTP status and nothing else. It is stored
 * on the job, so it must never contain an address or a message body.
 */

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** The provider delivers one message per key, so a retry cannot send twice. */
  idempotencyKey?: string;
  attachments?: Array<{ filename: string; content: string }>;
}

export interface Mailer {
  send(message: OutgoingEmail): Promise<{ id: string | null }>;
}

type Env = Record<string, string | undefined>;

const SEND_TIMEOUT_MS = 8000;

/** A mailer for this deployment, or null when email delivery is not configured. */
export function resendMailer(env: Env): Mailer | null {
  const key = env.RESEND_API_KEY;
  const from = env.SCHEDULER_FROM_EMAIL;
  if (!key || !from) return null;
  return {
    async send(message) {
      const headers: Record<string, string> = { authorization: `Bearer ${key}`, "content-type": "application/json" };
      if (message.idempotencyKey) headers["idempotency-key"] = message.idempotencyKey;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          ...(message.html ? { html: message.html } : {}),
          ...(message.attachments?.length
            ? {
                attachments: message.attachments.map((a) => ({
                  filename: a.filename,
                  content: Buffer.from(a.content, "utf8").toString("base64"),
                })),
              }
            : {}),
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`Email delivery failed with status ${response.status}`);
      const body = (await response.json().catch(() => null)) as { id?: unknown } | null;
      return { id: typeof body?.id === "string" ? body.id : null };
    },
  };
}

/**
 * Sends the verification code. The subject and body say nothing about any
 * legal matter, because email subjects show on lock screens. English only.
 */
export async function sendVerificationEmail(env: Env, to: string, code: string): Promise<void> {
  const mailer = resendMailer(env);
  if (!mailer) throw new Error("Email delivery is not configured.");
  await mailer.send({
    to,
    subject: "Your verification code from Muroff, Milestone & Milestone",
    text: [
      `Your verification code is ${code}.`,
      "",
      "Enter it on the scheduling page to confirm your call. It expires in 10 minutes.",
      "If you did not request this, you can ignore this message.",
      "",
      "Muroff, Milestone & Milestone, P.A. · 954.454.4522",
    ].join("\n"),
  });
}
