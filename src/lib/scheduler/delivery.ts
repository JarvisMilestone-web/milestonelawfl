/**
 * Sends the verification code by email through Resend.
 *
 * NOT YET EXERCISED: no provider key exists in this project yet. The subject
 * and body say nothing about any legal matter, because email subjects show on
 * lock screens. Only English copy exists so far; the other three languages
 * need human translation before launch.
 */
export async function sendVerificationEmail(
  env: Record<string, string | undefined>,
  to: string,
  code: string,
): Promise<void> {
  const key = env.RESEND_API_KEY;
  const from = env.SCHEDULER_FROM_EMAIL;
  if (!key || !from) throw new Error("Email delivery is not configured.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Your verification code from Muroff, Milestone & Milestone",
      text: [
        `Your verification code is ${code}.`,
        "",
        "Enter it on the scheduling page to confirm your call. It expires in 10 minutes.",
        "If you did not request this, you can ignore this message.",
        "",
        "Muroff, Milestone & Milestone, P.A. · 954.454.4522",
      ].join("\n"),
    }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Email delivery failed with status ${response.status}`);
}
