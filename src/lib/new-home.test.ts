import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AGENDA_LIMIT } from "./agenda";
import { FEES } from "./fees";
import { GOALS, agendaId } from "./life-planner";
import { DEED_ANSWERS, NEW_HOME_FEES, NEW_HOME_READY, PLAN_ANSWERS, headingFor, isDeedAnswer, isPlanAnswer, questionsFor } from "./new-home";
import { HOME_LAYERS, PLANNER_TOPICS } from "./planner";
import { PUBLIC_ROUTES } from "./routes";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

const every = PLAN_ANSWERS.flatMap((p) => DEED_ANSWERS.map((d) => ({ plan: p.id, deed: d.id, list: questionsFor(p.id, d.id) })));

describe("the new home page: two taps, three questions", () => {
  it("answers every pair of taps with three different questions", () => {
    expect(every).toHaveLength(9);
    for (const { plan, deed, list } of every) {
      expect(list, `${plan}/${deed}`).toHaveLength(3);
      expect(new Set(list.map((q) => q.id)).size, `${plan}/${deed}`).toBe(3);
      expect(list.length).toBeLessThan(AGENDA_LIMIT);
    }
  });

  it("hands back questions, never advice", () => {
    for (const { plan, deed, list } of every) {
      for (const q of list) {
        expect(q.q.trim().endsWith("?"), `${plan}/${deed}: ${q.q}`).toBe(true);
        expect(q.note.length, q.id).toBeGreaterThan(20);
        expect(`${q.q} ${q.note}`).not.toMatch(/\byou (need|should|must)\b/i);
        expect(`${q.q} ${q.note}`).not.toMatch(/guarantee|avoid probate|save (on )?tax|protects? your assets/i);
      }
    }
  });

  it("writes no question of its own: each is one the other tools already offer, under the same id", () => {
    const known = new Map<string, string>([
      ...HOME_LAYERS.map((l) => [l.id, l.question] as [string, string]),
      ...PLANNER_TOPICS.flatMap((t) => [[t.will.id, t.will.ask] as [string, string], [t.trust.id, t.trust.ask] as [string, string]]),
      ...GOALS.flatMap((g) => g.topics.map((t) => [agendaId(g.id, t.id), t.question] as [string, string])),
    ]);
    for (const { list } of every) for (const q of list) expect(known.get(q.id), q.id).toBe(q.q);
  });

  it("asks about the plan the visitor has, and about the record they have or have not seen", () => {
    expect(questionsFor("will", "seen").map((q) => q.id)).toEqual(["home-will", "layer-deed", "changing-home-people"]);
    expect(questionsFor("trust", "not-yet").map((q) => q.id)).toEqual(["layer-trust", "layer-recording", "home-trust"]);
    expect(questionsFor("none", "unsure").map((q) => q.id)).toEqual(["changing-family-documents", "layer-recording", "changing-home-people"]);
    expect(headingFor("will")).toContain("will");
    expect(headingFor("trust")).toContain("trust");
    expect(headingFor("none")).toContain("first plan");
  });

  it("accepts only its own answers", () => {
    expect(isPlanAnswer("trust")).toBe(true);
    expect(isPlanAnswer("llc")).toBe(false);
    expect(isDeedAnswer("not-yet")).toBe(true);
    expect(isDeedAnswer(undefined)).toBe(false);
  });

  it("quotes only fees from the published register, and types no figure", () => {
    const known = FEES.map((f) => f.id);
    for (const id of NEW_HOME_FEES) expect(known, id).toContain(id);
    expect(new Set(NEW_HOME_FEES).size).toBe(NEW_HOME_FEES.length);
    const source = readFileSync("src/lib/new-home.ts", "utf8") + readFileSync("src/components/NewHomeQuestions.tsx", "utf8") + readFileSync("src/app/new-home/page.tsx", "utf8");
    expect(source).not.toMatch(/\$\s?\d/);
  });

  it("asks for nothing to be sent, and takes nothing typed", () => {
    const words = NEW_HOME_READY.flatMap((r) => [r.title, r.sub]).join(" ");
    expect(words).not.toMatch(/\b(send|email|upload|attach)\b/i);
    expect(words).not.toMatch(/account number|social security|date of birth/i);
    const screen = readFileSync("src/components/NewHomeQuestions.tsx", "utf8") + readFileSync("src/app/new-home/page.tsx", "utf8");
    expect(screen).not.toMatch(/<input|<textarea|<select|type="file"/);
    expect(screen).toContain("No account or document upload required.");
  });

  it("is a public page, findable from the menu, the footer and search, with the photograph the firm chose", () => {
    const href = "/new-home/";
    expect(PUBLIC_ROUTES.some((r) => r.path === href)).toBe(true);
    expect(NAV.flatMap((n) => n.items ?? []).some((i) => i.href === href)).toBe(true);
    expect(SEARCH_INDEX.some((e) => e.href === href)).toBe(true);
    expect(readFileSync("src/components/Footer.tsx", "utf8")).toContain(`href: "${href}"`);
    const page = readFileSync("src/app/new-home/page.tsx", "utf8");
    expect(page).toContain('name="family-7"');
    expect(page).toContain("You got the keys.");
    expect(page).toContain("Now check the deed.");
  });
});

describe("the attorneys page: a Bar profile and a call for each attorney", () => {
  const page = readFileSync("src/app/attorneys/page.tsx", "utf8");

  it("links each attorney to the profile The Florida Bar keeps under their own number", () => {
    expect(page).toContain("https://www.floridabar.org/mybarprofile/${number}");
    const numbers = Array.from(page.matchAll(/barNumber: "(\d+)",\s+bar: "Florida Bar No\. (\d+)"/g));
    expect(numbers).toHaveLength(2);
    // The number in the link is the number printed on the page.
    for (const m of numbers) expect(m[1]).toBe(m[2]);
    expect(page).toContain("View Bar profile");
    expect(page).toContain('rel="noopener noreferrer"');
  });

  it("offers a call from each attorney's card without promising which attorney calls", () => {
    expect(page).toContain("href={`/schedule/?topic=${a.topic}`}");
    const topics = Array.from(page.matchAll(/topic: "([a-z-]+)"/g)).map((m) => m[1]);
    const booking = readFileSync("src/app/schedule/BookingFlow.tsx", "utf8");
    expect(topics).toHaveLength(2);
    for (const t of topics) expect(booking, t).toContain(`{ id: "${t}",`);
    expect(page).toContain("A booked call is with one of the firm&apos;s");
  });
});
