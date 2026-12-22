import { afterEach, describe, expect, it, vi } from "vitest";
import { SupabaseLedger } from "./supabase-ledger";
import { dateKey, localToUtc } from "./time";

/**
 * The database adapter, checked against what the live database returns.
 *
 * LIVE_INPUTS is the answer "milestonelaw-prod" gave to
 * sched_availability_inputs('initial-call', ...) on 2026-12-22, right after
 * the call line was set up (0007). The adapter is run on it with the network
 * call replaced, so this proves the app reads the real calendar correctly
 * without the test needing the database key.
 */

const NY = "America/New_York";

const LIVE_INPUTS = {
  busy: [] as Array<{ resource_id: string; start: string; end: string }>,
  service: {
    id: "initial-call",
    name: "Free initial attorney call",
    active: true,
    version: 1,
    step_min: 30,
    duration_min: 20,
    horizon_days: 21,
    effective_from: "2026-12-21T22:47:49.84554+00:00",
    buffer_after_min: 10,
    notice_business_min: 240,
  },
  closures: ["2026-12-25", "2027-01-01"],
  resources: ["call-line-1"],
  office_hours: [1, 2, 3, 4, 5].map((weekday) => ({ open: "09:00", close: "17:00", weekday })),
};

/** Tuesday 22 December 2026, 9:03 in the morning at the office. */
const NOW = localToUtc(2026, 12, 22, 9, 3, NY);

interface Sent {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function stubDatabase(answers: Record<string, unknown>, status = 200) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: { headers: Record<string, string>; body: string }) => {
      const fn = url.split("/rpc/")[1];
      sent.push({ url, headers: init.headers, body: JSON.parse(init.body) as Record<string, unknown> });
      return new Response(JSON.stringify(answers[fn] ?? null), { status });
    }),
  );
  return sent;
}

const ledger = () => new SupabaseLedger("https://db.example.test", "service-key");
const timeOf = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: NY, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ms);

afterEach(() => vi.unstubAllGlobals());

describe("the live calendar, read by the app", () => {
  it("asks the database for the service's inputs, with the key in the headers only", async () => {
    const sent = stubDatabase({ sched_availability_inputs: LIVE_INPUTS });
    await ledger().availability("initial-call", NOW);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("https://db.example.test/rest/v1/rpc/sched_availability_inputs");
    expect(sent[0].headers).toMatchObject({ apikey: "service-key", authorization: "Bearer service-key" });
    expect(sent[0].body).toMatchObject({ p_service: "initial-call", p_from: new Date(NOW).toISOString() });
    expect(JSON.stringify(sent[0].body)).not.toContain("service-key");
  });

  it("offers the first time four business hours out, on the half hour", async () => {
    stubDatabase({ sched_availability_inputs: LIVE_INPUTS });
    const slots = await ledger().availability("initial-call", NOW);
    expect(slots[0].start).toBe(localToUtc(2026, 12, 22, 13, 30, NY));
    expect(slots.every((s) => s.resourceIds.length === 1 && s.resourceIds[0] === "call-line-1")).toBe(true);
    expect(slots.every((s) => ["00", "30"].includes(timeOf(s.start).slice(3)))).toBe(true);
  });

  it("offers a full weekday from 9:00 to a last call at 4:30, sixteen times in all", async () => {
    stubDatabase({ sched_availability_inputs: LIVE_INPUTS });
    const slots = await ledger().availability("initial-call", NOW);
    const wednesday = slots.filter((s) => dateKey(s.start, NY) === "2026-12-23").map((s) => timeOf(s.start));
    expect(wednesday).toHaveLength(16);
    expect(wednesday[0]).toBe("09:00");
    expect(wednesday[wednesday.length - 1]).toBe("16:30");
    // A call and its ten-minute buffer end by closing time.
    expect(slots.every((s) => timeOf(s.start) >= "09:00" && timeOf(s.start) <= "16:30")).toBe(true);
  });

  it("offers nothing on Christmas Day, New Year's Day or a weekend, and nothing past three weeks", async () => {
    stubDatabase({ sched_availability_inputs: LIVE_INPUTS });
    const slots = await ledger().availability("initial-call", NOW);
    const days = new Set(slots.map((s) => dateKey(s.start, NY)));
    expect(days.has("2026-12-24")).toBe(true);
    expect(days.has("2026-12-25")).toBe(false);
    expect(days.has("2027-01-01")).toBe(false);
    expect(days.has("2026-12-26")).toBe(false);
    expect(days.has("2026-12-27")).toBe(false);
    expect(days.has("2026-12-28")).toBe(true);
    expect(Math.max(...slots.map((s) => s.start))).toBeLessThanOrEqual(NOW + 21 * 86_400_000);
  });

  it("takes a time off the page once the one call line is busy then", async () => {
    const ten = localToUtc(2026, 12, 23, 10, 0, NY);
    const busy = [{ resource_id: "call-line-1", start: new Date(ten).toISOString(), end: new Date(ten + 30 * 60_000).toISOString() }];
    stubDatabase({ sched_availability_inputs: { ...LIVE_INPUTS, busy } });
    const wednesday = (await ledger().availability("initial-call", NOW)).filter((s) => dateKey(s.start, NY) === "2026-12-23").map((s) => timeOf(s.start));
    expect(wednesday).toHaveLength(15);
    expect(wednesday).not.toContain("10:00");
    expect(wednesday).toContain("09:30");
    expect(wednesday).toContain("10:30");
  });

  it("offers nothing when the database knows no such service", async () => {
    stubDatabase({ sched_availability_inputs: { ...LIVE_INPUTS, service: null } });
    expect(await ledger().availability("initial-call", NOW)).toEqual([]);
  });
});

describe("holding a time through the adapter", () => {
  it("refuses a time outside the calendar without asking the database to hold it", async () => {
    const sent = stubDatabase({ sched_availability_inputs: LIVE_INPUTS });
    const christmas = localToUtc(2026, 12, 25, 10, 0, NY);
    expect(await ledger().placeHold({ serviceId: "initial-call", start: christmas, sessionKey: "s1", now: NOW })).toMatchObject({ ok: false, reason: "invalid-slot" });
    const evening = localToUtc(2026, 12, 23, 18, 0, NY);
    expect(await ledger().placeHold({ serviceId: "initial-call", start: evening, sessionKey: "s1", now: NOW })).toMatchObject({ ok: false, reason: "invalid-slot" });
    expect(sent.some((s) => s.url.endsWith("/sched_place_hold"))).toBe(false);
  });

  it("holds an open time and reports what the database answered", async () => {
    const start = localToUtc(2026, 12, 23, 10, 0, NY);
    const expires = new Date(NOW + 5 * 60_000).toISOString();
    const sent = stubDatabase({
      sched_availability_inputs: LIVE_INPUTS,
      sched_place_hold: { ok: true, hold_id: "h-1", resource_id: "call-line-1", expires_at: expires },
    });
    const held = await ledger().placeHold({ serviceId: "initial-call", start, sessionKey: "s1", now: NOW });
    expect(held).toEqual({ ok: true, holdId: "h-1", resourceId: "call-line-1", start, expiresAt: Date.parse(expires) });
    const call = sent.find((s) => s.url.endsWith("/sched_place_hold"));
    expect(call?.body).toEqual({ p_service: "initial-call", p_starts: new Date(start).toISOString(), p_session: "s1" });
  });

  it("fails with the status and nothing else when the database refuses the call", async () => {
    stubDatabase({}, 401);
    await expect(ledger().availability("initial-call", NOW)).rejects.toThrow("Scheduler database call sched_availability_inputs failed with status 401");
  });
});
