import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MATTERS } from "./checklist";
import { FEES } from "./fees";
import { GOALS, ORBIT_ANGLES, agendaId, goalOf, isGoal, orbitPoint } from "./life-planner";
import { PUBLIC_ROUTES } from "./routes";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

describe("what's changing: the planner's content", () => {
  it("gives every goal three subjects, three things to bring and at least two fees", () => {
    expect(GOALS.map((g) => g.id)).toEqual(["home", "trust", "family"]);
    for (const g of GOALS) {
      expect(g.topics.length, g.id).toBe(3);
      expect(g.bring.length, g.id).toBe(3);
      expect(g.fees.length, g.id).toBeGreaterThanOrEqual(2);
      expect(new Set(g.topics.map((t) => t.id)).size, g.id).toBe(3);
      expect(g.label && g.plan).toBeTruthy();
    }
  });

  it("offers each subject as a question to ask, with something to ask about it", () => {
    for (const g of GOALS) {
      for (const t of g.topics) {
        expect(t.question.trim().endsWith("?"), `${g.id}/${t.id}`).toBe(true);
        expect(t.body.length, `${g.id}/${t.id}`).toBeGreaterThan(30);
        expect(t.label.length, `${g.id}/${t.id}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it("never says what a person should do, and never asks for anything to be sent", () => {
    for (const g of GOALS) {
      const words = [...g.topics.flatMap((t) => [t.question, t.body]), ...g.bring].join(" ");
      expect(words, g.id).not.toMatch(/\byou (need|should|must)\b/i);
      expect(words, g.id).not.toMatch(/\b(send|email|upload|attach)\b/i);
      expect(words, g.id).not.toMatch(/guarantee|avoid probate|save (on )?tax|protects? your assets/i);
      expect(words, g.id).not.toMatch(/account number|social security|date of birth/i);
    }
  });

  it("quotes only fees that are in the published register, each once", () => {
    const known = FEES.map((f) => f.id);
    for (const g of GOALS) {
      for (const id of g.fees) expect(known, `${g.id}: ${id}`).toContain(id);
      expect(new Set(g.fees).size, g.id).toBe(g.fees.length);
    }
    // No figure is typed into the planner itself.
    const source = readFileSync("src/lib/life-planner.ts", "utf8") + readFileSync("src/components/LifePlanner.tsx", "utf8");
    expect(source).not.toMatch(/\$\s?\d/);
  });

  it("points each goal at a preparation list and a booking topic that exist", () => {
    const matters = MATTERS.map((m) => m.id);
    for (const g of GOALS) {
      expect(matters, g.id).toContain(g.matter);
      expect(["wills-trusts", "deed-review", "real-estate"], g.id).toContain(g.topic);
    }
  });

  it("gives every question its own place on the agenda", () => {
    const ids = GOALS.flatMap((g) => g.topics.map((t) => agendaId(g.id, t.id)));
    expect(new Set(ids).size).toBe(9);
    expect(agendaId("home", "deed")).toBe("changing-home-deed");
    expect(isGoal("trust")).toBe(true);
    expect(isGoal("probate")).toBe(false);
    expect(goalOf("family").plan).toBe("Family plan");
  });

  it("has nowhere to type, and talks to no server", () => {
    const source = readFileSync("src/components/LifePlanner.tsx", "utf8");
    expect(source).not.toMatch(/<input|<textarea|<select|contentEditable|\bfetch\(|\/api\//);
  });
});

describe("what's changing: the diagram", () => {
  it("places the three subjects above, lower left and lower right, inside the box", () => {
    const [top, left, right] = ORBIT_ANGLES.map((a) => orbitPoint(a));
    expect(top.left).toBeCloseTo(50, 5);
    expect(top.top).toBeCloseTo(14, 5);
    expect(left.left).toBeLessThan(25);
    expect(right.left).toBeGreaterThan(75);
    expect(left.top).toBeCloseTo(right.top, 5);
    expect(left.top).toBeGreaterThan(60);
    for (const p of [top, left, right]) {
      expect(p.left).toBeGreaterThan(5);
      expect(p.left).toBeLessThan(95);
      expect(p.top).toBeGreaterThan(5);
      expect(p.top).toBeLessThan(95);
    }
  });
});

describe("what's changing: where it is linked", () => {
  it("is in the page list, the Tools menu and the search box", () => {
    const href = "/tools/whats-changing/";
    expect(PUBLIC_ROUTES.some((r) => r.path === href)).toBe(true);
    expect(NAV.flatMap((n) => ("items" in n && n.items ? n.items : [])).some((i) => i.href === href)).toBe(true);
    expect(SEARCH_INDEX.some((e) => e.href === href)).toBe(true);
  });
});
