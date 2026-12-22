import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CHECKLIST,
  EMPTY_CHECKLIST,
  FACTS,
  GROUP_ORDER,
  MATTERS,
  checklistFor,
  factsFor,
  matterForTopic,
  parseSaved,
  progress,
  readyHref,
  stageLabel,
} from "./checklist";
import type { FactId, MatterId, StageId } from "./checklist";
import { PUBLIC_ROUTES } from "./routes";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

const matters = MATTERS.map((m) => m.id);
const stages: StageId[] = ["call", "signing"];
const ids = (matter: MatterId, stage: StageId, facts: FactId[] = []) => checklistFor(matter, stage, facts).map((i) => i.id);

describe("the preparation list", () => {
  it("gives every item its own id, a reason and a known group", () => {
    const all = CHECKLIST.map((i) => i.id);
    expect(new Set(all).size).toBe(all.length);
    for (const item of CHECKLIST) {
      expect(item.text.length, item.id).toBeGreaterThan(10);
      expect(item.why.length, item.id).toBeGreaterThan(15);
      expect(GROUP_ORDER, item.id).toContain(item.group);
      expect(item.matters.length, item.id).toBeGreaterThan(0);
      // Ids say which day they belong to, so a saved tick can never move between days.
      expect(item.id.startsWith(item.stage === "call" ? "c-" : "s-"), item.id).toBe(true);
    }
  });

  it("has something to have, something to know and something to ask for every subject on both days", () => {
    for (const matter of matters) {
      for (const stage of stages) {
        const list = checklistFor(matter, stage, []);
        expect(list.length, `${matter} ${stage}`).toBeGreaterThanOrEqual(4);
        for (const group of GROUP_ORDER) expect(list.some((i) => i.group === group), `${matter} ${stage} ${group}`).toBe(true);
      }
    }
  });

  it("adds an item only when the visitor ticks what it depends on", () => {
    expect(ids("will", "call")).not.toContain("c-guardian");
    expect(ids("will", "call", ["children"])).toContain("c-guardian");
    expect(ids("trust", "call", ["home"])).toContain("c-deed-copy-trust");
    expect(ids("will", "call", ["partner"])).toContain("c-marital-agreement");
    expect(ids("deed", "signing", ["partner"])).toContain("s-ask-spouse");
    expect(ids("deed", "signing")).not.toContain("s-ask-spouse");
  });

  it("swaps an item when a tick makes it wrong", () => {
    expect(ids("closing", "call")).toContain("c-contract-draft");
    expect(ids("closing", "call")).not.toContain("c-contract");
    expect(ids("closing", "call", ["signed"])).toContain("c-contract");
    expect(ids("closing", "call", ["signed"])).not.toContain("c-contract-draft");
    // A seller is not asked about a loan, or about the amount due at closing.
    expect(ids("closing", "call", ["selling"])).not.toContain("c-loan");
    expect(ids("closing", "signing", ["selling"])).not.toContain("s-funds");
    expect(ids("closing", "signing", ["selling"])).toContain("s-keys");
  });

  it("ignores a tick that does not belong to the subject", () => {
    // "I am the seller" is a closing question; it must not change a will's list.
    expect(ids("will", "call", ["selling", "signed"])).toEqual(ids("will", "call"));
    expect(ids("closing", "call", ["children", "partner"])).toEqual(ids("closing", "call"));
  });

  it("offers no tick that changes nothing, and uses no tick it does not offer", () => {
    for (const matter of matters) {
      for (const fact of factsFor(matter)) {
        const changes = stages.some((s) => ids(matter, s, [fact.id]).join() !== ids(matter, s).join());
        expect(changes, `${matter}: ${fact.id}`).toBe(true);
      }
    }
    for (const item of CHECKLIST) {
      for (const fact of [item.fact, item.unless]) {
        if (!fact) continue;
        const offered = FACTS.find((f) => f.id === fact);
        expect(offered, item.id).toBeDefined();
        for (const matter of item.matters) expect(offered?.matters, `${item.id} for ${matter}`).toContain(matter);
      }
    }
  });

  it("asks for photo ID on every signing or closing day, and warns about wiring money at a closing", () => {
    for (const matter of matters) expect(ids(matter, "signing")).toContain("s-id");
    expect(ids("closing", "signing")).toContain("s-wire");
    expect(stageLabel("closing", "signing")).toBe("Closing day");
    expect(stageLabel("will", "signing")).toBe("Signing day");
    expect(stageLabel("deed", "call")).toBe("The first call");
  });

  it("never asks for a document to be sent, and never says which document a person needs", () => {
    for (const item of CHECKLIST) {
      const words = `${item.text} ${item.why}`;
      // The only mention of sending is the instruction not to. One item is the
      // exception by design: the warning about fake wiring instructions.
      if (item.id === "s-wire") expect(item.why).toContain("Never rely on an email alone");
      else expect(words.replace(/do not send/gi, ""), item.id).not.toMatch(/\b(send|email|upload|fax|attach)\b/i);
      expect(words, item.id).not.toMatch(/\byou (need|should have|should get|must have) a (will|trust|deed)\b/i);
      expect(words, item.id).not.toMatch(/guarantee|avoid probate|save (on )?tax|protects? your assets/i);
      // Nothing asks for account numbers, a Social Security number or a date of birth.
      expect(words.replace(/account numbers are not needed/i, ""), item.id).not.toMatch(/account number|social security|date of birth|\bssn\b/i);
    }
  });

  it("puts each question for the office as a question, and every other item as a thing", () => {
    for (const item of CHECKLIST) {
      expect(item.text.trim().endsWith("?"), item.id).toBe(item.group === "ask");
    }
  });

  it("points only at pages that exist and at booking topics the booking page accepts", () => {
    const pages = PUBLIC_ROUTES.map((r) => r.path);
    for (const item of CHECKLIST) if (item.link) expect(pages, item.id).toContain(item.link.href);
    for (const m of MATTERS) expect(["wills-trusts", "deed-review", "real-estate"]).toContain(m.topic);
  });

  it("counts what is ticked, and leaves the questions for the office out of the count", () => {
    const list = checklistFor("will", "call", []);
    const countable = list.filter((i) => i.group !== "ask");
    expect(progress(list, [])).toEqual({ done: 0, total: countable.length });
    expect(progress(list, [countable[0].id, "c-ask-fee", "s-id", "not-an-item"])).toEqual({ done: 1, total: countable.length });
    expect(progress(list, countable.map((i) => i.id)).done).toBe(countable.length);
  });
});

describe("what the browser keeps", () => {
  it("starts empty when nothing was kept or what was kept is not a list", () => {
    for (const value of [null, undefined, "will", 7, [], { matter: "probate", stage: "trial", facts: "partner", done: {} }]) {
      expect(parseSaved(value)).toEqual(EMPTY_CHECKLIST);
    }
  });

  it("keeps only the list's own ids, so typed text can never be stored", () => {
    const saved = parseSaved({
      matter: "deed",
      stage: "signing",
      facts: ["partner", "partner", "astronaut", 4],
      done: ["s-id", "s-id", "my account number is 1234", "<script>", 9],
      note: "a visitor's own words",
    });
    expect(saved).toEqual({ matter: "deed", stage: "signing", facts: ["partner"], done: ["s-id"] });
    expect(JSON.stringify(saved)).not.toMatch(/account|script|own words/);
  });
});

describe("where the list is linked", () => {
  it("is in the page list, the Tools menu and the search box", () => {
    expect(PUBLIC_ROUTES.some((r) => r.path === "/tools/what-to-bring/")).toBe(true);
    const menu = NAV.flatMap((n) => ("items" in n && n.items ? n.items : [])).map((i) => i.href);
    expect(menu).toContain("/tools/what-to-bring/");
    expect(SEARCH_INDEX.some((e) => e.href === "/tools/what-to-bring/")).toBe(true);
  });

  it("opens on the right subject from a booking topic, and plainly when the topic does not say", () => {
    expect(readyHref("wills-trusts")).toBe("/tools/what-to-bring/?for=will");
    expect(readyHref("deed-review")).toBe("/tools/what-to-bring/?for=deed");
    expect(readyHref("real-estate")).toBe("/tools/what-to-bring/?for=closing");
    for (const topic of ["help-me-choose", "", null, undefined, "nonsense"]) expect(readyHref(topic)).toBe("/tools/what-to-bring/");
    expect(matterForTopic("help-me-choose")).toBeNull();
  });

  it("is offered once a call is booked, with the subject only when this visit chose it", () => {
    const flow = readFileSync("src/app/schedule/BookingFlow.tsx", "utf8");
    expect(flow).toContain("readyHref(topicKnown ? topic : null)");
    expect(flow).toContain("if (!moving) setTopicKnown(true);");
  });
});
