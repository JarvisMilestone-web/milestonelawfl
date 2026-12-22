import { describe, expect, it } from "vitest";
import { INITIAL_CALL, OFFICE } from "./config";
import { MemoryLedger } from "./ledger";
import { callerTag, enforceLimits, rulesFor, tag } from "./limits";

const SECRET = "test-secret";
const NOW = Date.UTC(2027, 0, 11, 14, 0, 0);
const MINUTE = 60_000;

const ledger = () => new MemoryLedger(OFFICE, [INITIAL_CALL]);

async function ask(l: MemoryLedger, action: string, body: Record<string, unknown>, from: string, now = NOW) {
  return enforceLimits({ ledger: l, secret: SECRET, action, body, forwardedFor: from, now });
}

describe("who is asking", () => {
  it("is a keyed hash of the first forwarded address, never the address itself", () => {
    const a = callerTag(SECRET, "203.0.113.7, 10.0.0.1");
    expect(a).toBe(callerTag(SECRET, "203.0.113.7"));
    expect(a).not.toBe(callerTag(SECRET, "203.0.113.8"));
    expect(a).not.toBe(callerTag("another-secret", "203.0.113.7"));
    expect(a).toMatch(/^[a-f0-9]{24}$/);
    expect(a).not.toContain("203");
    // No header at all still gets a bucket, shared by everyone without one.
    expect(callerTag(SECRET, null)).toBe(callerTag(SECRET, ""));
  });

  it("puts nothing readable in a bucket name", () => {
    const rules = rulesFor("verify", callerTag(SECRET, "203.0.113.7"), SECRET, { email: "Alex@Example.com" });
    const names = rules.map((r) => r.bucket).join(" ");
    expect(names).not.toMatch(/alex|example|203\.0/i);
    // The same address in another case or with spaces is the same bucket.
    expect(rulesFor("verify", "x", SECRET, { email: " alex@example.com " })[1].bucket).toBe(rules[1].bucket);
    expect(rules[1].bucket).toBe(`verify:to:${tag(SECRET, "alex@example.com")}`);
  });
});

describe("request limits", () => {
  it("lets ordinary use through and stops a caller who holds time after time", async () => {
    const l = ledger();
    for (let i = 0; i < 20; i++) expect(await ask(l, "holds", { start: 1 }, "203.0.113.7")).toBeNull();
    const over = await ask(l, "holds", { start: 1 }, "203.0.113.7");
    expect(over).toMatchObject({ status: 429, body: { error: "slow-down" } });
    expect(over?.body.message).toContain("954.454.4522");
    // Someone else is not affected, and the first caller is let back in when the window turns.
    expect(await ask(l, "holds", { start: 1 }, "203.0.113.8")).toBeNull();
    expect(await ask(l, "holds", { start: 1 }, "203.0.113.7", NOW + 10 * MINUTE)).toBeNull();
  });

  it("will not send code after code to one address, whoever asks", async () => {
    const l = ledger();
    const body = { email: "target@example.com" };
    // Three different callers each ask once: all sent.
    for (const from of ["203.0.113.1", "203.0.113.2", "203.0.113.3"]) expect(await ask(l, "verify", body, from)).toBeNull();
    // A fourth caller, who has asked for nothing before, is still refused for that address.
    expect(await ask(l, "verify", body, "203.0.113.4")).toMatchObject({ status: 429 });
    // The same caller may still verify their own, different, address.
    expect(await ask(l, "verify", { email: "someone-else@example.com" }, "203.0.113.4")).toBeNull();
  });

  it("caps one address at ten codes in a day even when the requests are spread out", async () => {
    const l = ledger();
    const body = { email: "target@example.com" };
    let sent = 0;
    // Two requests every ten minutes from a fresh caller each time stays under the short limit.
    for (let window = 0; window < 8; window++) {
      for (let i = 0; i < 2; i++) {
        const answer = await ask(l, "verify", body, `198.51.100.${window * 2 + i}`, NOW + window * 10 * MINUTE);
        if (answer === null) sent += 1;
      }
    }
    expect(sent).toBe(10);
  });

  it("stops one caller sending many codes to many addresses", async () => {
    const l = ledger();
    for (let i = 0; i < 6; i++) expect(await ask(l, "verify", { email: `a${i}@example.com` }, "203.0.113.7")).toBeNull();
    expect(await ask(l, "verify", { email: "a7@example.com" }, "203.0.113.7")).toMatchObject({ status: 429 });
  });

  it("keeps the office from being flooded with callbacks, by one caller or by many", async () => {
    const l = ledger();
    for (let i = 0; i < 4; i++) expect(await ask(l, "callbacks", {}, "203.0.113.7")).toBeNull();
    expect(await ask(l, "callbacks", {}, "203.0.113.7")).toMatchObject({ status: 429 });

    const flood = ledger();
    let taken = 0;
    for (let i = 0; i < 60; i++) if ((await ask(flood, "callbacks", {}, `198.51.100.${i}`)) === null) taken += 1;
    expect(taken).toBe(40);
  });

  it("has a rule for every action that writes or checks a token, and none for an unknown one", () => {
    for (const action of ["holds", "verify", "appointments", "change", "cancel", "callbacks", "manage"]) {
      expect(rulesFor(action, "c", SECRET, {}).length).toBeGreaterThan(0);
    }
    expect(rulesFor("nope", "c", SECRET, {})).toEqual([]);
  });
});

describe("the counter itself", () => {
  it("counts per bucket and per window", async () => {
    const l = ledger();
    const hit = (bucket: string, now = NOW) => l.rateHit({ bucket, limit: 2, windowSec: 60, now });
    expect(await hit("a")).toBe(true);
    expect(await hit("a")).toBe(true);
    expect(await hit("a")).toBe(false);
    expect(await hit("b")).toBe(true);
    expect(await hit("a", NOW + MINUTE)).toBe(true);
  });

  it("refuses a request it cannot count", async () => {
    const l = ledger();
    expect(await l.rateHit({ bucket: "", limit: 5, windowSec: 60, now: NOW })).toBe(false);
    expect(await l.rateHit({ bucket: "a", limit: 0, windowSec: 60, now: NOW })).toBe(false);
  });
});
