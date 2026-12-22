import { afterEach, describe, expect, it, vi } from "vitest";
import { resendMailer, sendVerificationEmail } from "./delivery";

const env = { RESEND_API_KEY: "re_test_key", SCHEDULER_FROM_EMAIL: "Milestone Law <calls@example.test>" };

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn<(url: string | URL | Request, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe("email delivery", () => {
  it("is absent until both the key and the sender address are set", () => {
    expect(resendMailer({})).toBeNull();
    expect(resendMailer({ RESEND_API_KEY: "re_test_key" })).toBeNull();
    expect(resendMailer(env)).not.toBeNull();
  });

  it("posts one message with its idempotency key and a base64 attachment", async () => {
    const fetchMock = stubFetch(200, { id: "msg_1" });
    const result = await resendMailer(env)!.send({
      to: "alex@example.com",
      subject: "Subject",
      text: "Text",
      html: "<p>Html</p>",
      idempotencyKey: "notice-abc",
      attachments: [{ filename: "call.ics", content: "BEGIN:VCALENDAR\r\nзвонок" }],
    });
    expect(result).toEqual({ id: "msg_1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer re_test_key");
    expect(headers["idempotency-key"]).toBe("notice-abc");
    const sent = JSON.parse(String(init?.body));
    expect(sent).toMatchObject({ from: env.SCHEDULER_FROM_EMAIL, to: ["alex@example.com"], subject: "Subject", text: "Text", html: "<p>Html</p>" });
    expect(sent.attachments).toHaveLength(1);
    expect(sent.attachments[0].filename).toBe("call.ics");
    expect(Buffer.from(sent.attachments[0].content, "base64").toString("utf8")).toBe("BEGIN:VCALENDAR\r\nзвонок");
  });

  it("sends a plain message without a key header, html or attachments", async () => {
    const fetchMock = stubFetch(200, { id: "msg_2" });
    await sendVerificationEmail(env, "alex@example.com", "ABC234");
    const init = fetchMock.mock.calls[0][1];
    expect(init?.headers as Record<string, string>).not.toHaveProperty("idempotency-key");
    const sent = JSON.parse(String(init?.body));
    expect(sent.text).toContain("ABC234");
    expect(sent).not.toHaveProperty("html");
    expect(sent).not.toHaveProperty("attachments");
  });

  it("fails with the status alone, never echoing what the provider said", async () => {
    stubFetch(422, { message: "Invalid `to` field: alex@example.com" });
    await expect(resendMailer(env)!.send({ to: "alex@example.com", subject: "s", text: "t" })).rejects.toThrow(
      /^Email delivery failed with status 422$/,
    );
  });

  it("refuses to send a code when delivery is not configured", async () => {
    await expect(sendVerificationEmail({}, "alex@example.com", "ABC234")).rejects.toThrow("not configured");
  });
});
