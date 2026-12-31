import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { figure, priceNote } from "./fees";
import {
  CALENDAR_ENTRY,
  COHORTS,
  DESK_MENU,
  FUNNEL_STEPS,
  INTAKE_LOG,
  INTAKE_SAMPLE,
  INTAKE_START,
  SEGMENTS,
  SMALL_SEGMENT,
  TOPICS,
  approvedMessage,
  biggestDrop,
  cohortsFrom,
  decisions,
  funnel,
  funnelOf,
  heldTopics,
  intakeCan,
  intakeHistory,
  intakeReducer,
  intakeRows,
  invitationOpen,
  monthLabel,
  releaseSummary,
  settledFees,
  staffCard,
} from "./practice-desk";
import type { Cohort, IntakeAction, IntakeState } from "./practice-desk";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "./routes";
import { REVIEWED_EMAIL_LANGUAGES, REVIEWED_PAGE_LANGUAGES } from "./scheduler/config";
import type { DeskInsights } from "./scheduler/desk-types";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

const run = (types: IntakeAction["type"][], from: IntakeState = INTAKE_START) => types.reduce((s, type) => intakeReducer(s, { type }), from);

describe("practice desk: review before engagement", () => {
  it("holds the engagement invitation from the moment a possible match is found", () => {
    expect(invitationOpen(INTAKE_START)).toBe(false);
    expect(intakeRows(INTAKE_START).map((r) => r.sub)).toEqual(["Blocked pending lawyer review", "Duty attorney", "Paused while the review is open"]);
    expect(staffCard(INTAKE_START)).toMatchObject({ title: "Review pending", tone: "pending" });
  });

  it("lets only a lawyer's answer move the file, and only after the review was asked for", () => {
    // Nobody can clear or decline a review that has not been requested.
    expect(intakeCan(INTAKE_START, "clear")).toBe(false);
    expect(intakeCan(INTAKE_START, "decline")).toBe(false);
    expect(run(["clear", "decline"])).toEqual(INTAKE_START);
    const asked = run(["request"]);
    expect(asked.stage).toBe("requested");
    // Asking does not release anything.
    expect(invitationOpen(asked)).toBe(false);
    expect(intakeRows(asked)[0].sub).toBe("Blocked pending lawyer review");
    expect(run(["request"], asked)).toEqual(asked);
  });

  it("releases the invitation only when the review is cleared", () => {
    const cleared = run(["request", "clear"]);
    expect(invitationOpen(cleared)).toBe(true);
    expect(intakeRows(cleared).map((r) => r.sub)).toEqual(["Released by the duty attorney", "Duty attorney. Review closed", "Running again"]);
    expect(staffCard(cleared).tone).toBe("cleared");
    const declined = run(["request", "decline"]);
    expect(invitationOpen(declined)).toBe(false);
    expect(intakeRows(declined)[0].sub).toContain("Not sent");
    expect(intakeRows(declined)[2].sub).toBe("Stopped for this file");
    // A closed review is closed: it cannot be flipped the other way.
    expect(run(["decline"], cleared)).toEqual(cleared);
    expect(run(["clear"], declined)).toEqual(declined);
    expect(run(["request", "clear", "restart"])).toEqual(INTAKE_START);
  });

  it("never tells scheduling staff, or a caller, who or what matched", () => {
    const states = [INTAKE_START, run(["request"]), run(["request", "clear"]), run(["request", "decline"])];
    const words = [
      ...states.flatMap((s) => [staffCard(s).title, staffCard(s).body, approvedMessage(s).title, approvedMessage(s).body, ...intakeRows(s).flatMap((r) => [r.title, r.sub, r.detail])]),
      ...Object.values(INTAKE_LOG),
    ].join(" ");
    // The sample holds a reference and a broad topic, and no person's name at all.
    expect(Object.values(INTAKE_SAMPLE).join(" ")).not.toMatch(/\b(Mr|Mrs|Ms|Dr)\b|Taylor|Milestone/);
    expect(words).not.toMatch(/matched with|former client|opposing party|adverse/i);
    for (const s of states) expect(approvedMessage(s).body).not.toMatch(/conflict|match|another client/i);
    expect(staffCard(INTAKE_START).body).toContain("Do not describe a match to a caller.");
    expect(approvedMessage(run(["request", "decline"])).title).toBe("Approved closing message");
    expect(approvedMessage(INTAKE_START).title).toBe("Approved holding message");
    // Either message tells a person with a deadline what to do.
    for (const s of states) expect(approvedMessage(s).body).toMatch(/deadline/);
  });

  it("keeps other parties and case details out of the calendar", () => {
    expect(CALENDAR_ENTRY.filter((c) => c.shown).map((c) => c.label)).toEqual(["Reference", "Broad topic", "Length"]);
    expect(CALENDAR_ENTRY.filter((c) => !c.shown).map((c) => c.label)).toEqual(["Other parties", "Case details"]);
    for (const c of CALENDAR_ENTRY.filter((x) => !x.shown)) expect(c.value).toBe("Kept in the conflict system");
  });

  it("writes down each step, newest first", () => {
    const lines = intakeHistory(run(["request", "clear"]));
    expect(lines.map((l) => l.n)).toEqual(["03", "02", "01"]);
    expect(lines[0].text).toBe(INTAKE_LOG.cleared);
    expect(intakeHistory(run(["clear"]))).toHaveLength(1);
  });
});

describe("practice desk: resolve before publishing", () => {
  it("lists what the website's own switches say is still waiting", () => {
    const list = decisions();
    expect(list.map((d) => d.id)).toEqual(["page-ru", "page-uk", "emails"]);
    // The list follows the switches: today no translation has been approved.
    expect(REVIEWED_PAGE_LANGUAGES).toEqual(["en"]);
    expect(REVIEWED_EMAIL_LANGUAGES).toEqual(["en"]);
    expect(list.every((d) => d.open && d.owner === "Attorney")).toBe(true);
    expect(releaseSummary(list)).toMatchObject({ open: 3, label: "3 open decisions", held: true, title: "Release on hold" });
  });

  it("drops an item by itself once the firm approves it", () => {
    const russian = decisions(["en", "ru"], ["en"]);
    expect(russian.find((d) => d.id === "page-ru")).toMatchObject({ open: false, detail: "Signed off. The page is public." });
    expect(releaseSummary(russian).label).toBe("2 open decisions");
    const emails = decisions(["en", "ru", "uk"], ["en", "ru"]);
    // Emails stay open until every offered language is approved, and say which one is left.
    expect(emails.find((d) => d.id === "emails")).toMatchObject({ open: true });
    expect(emails.find((d) => d.id === "emails")?.detail).toContain("Ukrainian");
    expect(emails.find((d) => d.id === "emails")?.detail).not.toContain("Russian and");
    expect(releaseSummary(emails).label).toBe("1 open decision");
    const all = decisions(["en", "ru", "uk"], ["en", "ru", "uk"]);
    expect(releaseSummary(all)).toMatchObject({ open: 0, held: false, title: "Nothing on hold" });
  });

  it("points each draft at a page that exists and is still kept from search engines", () => {
    for (const d of decisions().filter((x) => x.href)) {
      expect(PRIVATE_ROUTES, d.id).toContain(d.href);
      expect(d.now).toContain("draft");
    }
  });

  it("shows the two settled fees with the register's own figures", () => {
    const fees = settledFees();
    expect(fees.map((f) => f.id)).toEqual(["fee-deed", "fee-lady-bird-deed"]);
    expect(fees[0].figures).toBe(`${figure("deed")} / ${String(priceNote("deed")).replace(" + recording on its own", "")}`);
    expect(fees[1].figures).toBe(`${figure("lady-bird-deed")} / ${String(priceNote("lady-bird-deed")).replace(" + recording on its own", "")}`);
    for (const f of fees) {
      expect(f.now).toContain("beside a package");
      expect(f.then).toContain("on its own");
    }
    // No figure is typed into the desk's own files.
    const typed = ["src/lib/practice-desk.ts", ...readdirSync("src/components/desk").map((f) => path.join("src/components/desk", f))].filter((f) => /\$\s?\d/.test(readFileSync(f, "utf8")));
    expect(typed).toEqual([]);
  });
});

describe("practice desk: what happened after the click", () => {
  it("adds the newest sample month up to the planned screen's figures", () => {
    const all = funnel(COHORTS[0].id, "all");
    expect(all.steps.map((s) => s.count)).toEqual([120, 72, 54, 18]);
    expect(all.steps.map((s) => s.label)).toEqual([...FUNNEL_STEPS]);
    expect(all.keptRate).toBe(75);
    expect(all.sentence).toBe("54 attended out of 72 confirmed. Review cancellations and missed calls before increasing spend.");
    expect(all.suppressed).toBe(false);
    expect(all.steps[0]).toMatchObject({ share: 1, kept: null });
    expect(all.steps[1].share).toBeCloseTo(0.6, 5);
    expect(all.steps[2].kept).toBeCloseTo(0.75, 5);
    // The kept rate climbs across the three sample months: 63, 68, 75.
    expect(COHORTS.map((c) => funnel(c.id, "all").keptRate)).toEqual([75, 68, 63]);
  });

  it("only ever loses people from one step to the next, in every month and topic", () => {
    for (const c of COHORTS) {
      for (const counts of Object.values(c.counts)) {
        for (let i = 1; i < counts.length; i += 1) expect(counts[i], c.id).toBeLessThanOrEqual(counts[i - 1]);
      }
      const all = funnel(c.id, "all").steps.map((s) => s.count as number);
      expect([...all].sort((a, b) => b - a)).toEqual(all);
    }
    expect(TOPICS.map((t) => t.id)).toEqual(["wills-trusts", "real-estate", "deed-review", "help-me-choose"]);
    expect(SEGMENTS.map((s) => s.id)).toEqual(["all", ...TOPICS.map((t) => t.id)]);
  });

  it("holds back a small group instead of reporting it", () => {
    const deeds = funnel(COHORTS[0].id, "deed-review");
    expect(deeds.steps.map((s) => s.count)).toEqual([16, null, null, null]);
    expect(deeds.suppressed).toBe(true);
    expect(deeds.keptRate).toBeNull();
    expect(deeds.sentence).toContain("Too few calls");
    expect(biggestDrop(deeds)).toBeNull();
    // A held figure takes its share and its rate with it.
    for (const s of deeds.steps.filter((x) => x.count === null)) expect([s.share, s.kept]).toEqual([null, null]);
    // No topic figure under the limit is ever shown.
    for (const c of COHORTS) {
      for (const t of TOPICS) {
        for (const s of funnel(c.id, t.id).steps) if (s.count !== null) expect(s.count, `${c.id}/${t.id}`).toBeGreaterThanOrEqual(SMALL_SEGMENT);
      }
    }
    // A topic large enough at every step it needs is reported in full.
    expect(funnel(COHORTS[0].id, "wills-trusts")).toMatchObject({ keptRate: 79, suppressed: false });
  });

  it("never leaves one figure alone to be found by subtracting from the total", () => {
    for (const c of COHORTS) for (const held of heldTopics(c.counts)) expect(held.size, c.id).not.toBe(1);
    // One small topic among large ones: the smallest of the others is held with it.
    const lone: Cohort = { id: "x", label: "Test", counts: { "wills-trusts": [80, 60, 50, 30], "real-estate": [40, 30, 25, 12], "deed-review": [30, 20, 14, 11], "help-me-choose": [20, 9, 12, 10] } };
    const held = heldTopics(lone.counts);
    expect(Array.from(held[0])).toEqual([]);
    expect(Array.from(held[1]).sort()).toEqual(["deed-review", "help-me-choose"]);
    expect(Array.from(held[2])).toEqual([]);
    // The topic held only to protect another loses that figure, and every rate that needs it.
    const deeds = funnelOf(lone, "deed-review");
    expect(deeds.steps.map((s) => s.count)).toEqual([30, null, 14, 11]);
    expect(deeds.steps[2].kept).toBeNull();
    expect(deeds.keptRate).toBeNull();
    expect(deeds.steps[2].share).toBeCloseTo(14 / 30, 5);
    // The total is still the true total.
    expect(funnelOf(lone, "all").steps.map((s) => s.count)).toEqual([170, 119, 101, 63]);
    // A topic whose starting figure is held shows no share at any step.
    const small: Cohort = { id: "y", label: "Test", counts: { ...lone.counts, "deed-review": [8, 8, 8, 8], "help-me-choose": [9, 9, 9, 9] } };
    expect(funnelOf(small, "deed-review").steps.every((s) => s.count === null && s.share === null)).toBe(true);
  });

  it("says where a month loses the most people", () => {
    expect(biggestDrop(funnel(COHORTS[0].id, "all"))).toEqual({ from: "Started booking", to: "Confirmed", lost: 48 });
    expect(funnel("no-such-month", "all").steps[0].count).toBe(120);
  });

  it("says plainly that the figures are invented", () => {
    const screen = readFileSync("src/components/desk/Insights.tsx", "utf8");
    expect(screen).toContain('"Synthetic monthly cohort", "No live analytics"');
    expect(screen).toContain("Invented figures.");
    expect(screen).toContain("Sample only · Suppress small segments and keep client identifiers outside advertising tools.");
    for (const c of COHORTS) expect(c.label).toMatch(/^Sample month \d$/);
  });
});

describe("practice desk: the firm's own months", () => {
  const months: DeskInsights = {
    now: Date.UTC(2027, 1, 3, 14),
    months: [
      {
        month: "2027-02",
        counts: { "wills-trusts": [24, 20, 12, 4], "real-estate": [12, 10, 5, 1], "deed-review": [3, 2, 1, 0], "help-me-choose": [2, 1, 0, 0] },
        pending: { "wills-trusts": 4, "real-estate": 0, "deed-review": 1, "help-me-choose": 1 },
        unmarked: 3,
      },
      {
        month: "2027-01",
        counts: { "wills-trusts": [30, 18, 13, 5], "real-estate": [20, 12, 9, 2], "deed-review": [0, 0, 0, 0], "help-me-choose": [0, 0, 0, 0] },
        pending: { "wills-trusts": 0, "real-estate": 0, "deed-review": 0, "help-me-choose": 0 },
        unmarked: 0,
      },
    ],
  };

  it("names each month and keeps the order the desk sends, newest first", () => {
    const cohorts = cohortsFrom(months);
    expect(cohorts.map((c) => [c.id, c.label])).toEqual([["2027-02", "February 2027"], ["2027-01", "January 2027"]]);
    expect(monthLabel("2026-12")).toBe("December 2026");
    expect(cohorts[0].unmarked).toBe(3);
    expect(funnelOf(cohorts[1], "all").steps.map((s) => s.count)).toEqual([50, 30, 22, 7]);
    expect(funnel("2027-01", "all", cohorts).keptRate).toBe(73);
  });

  it("leaves a call that has no outcome yet out of the kept rate, and says how many", () => {
    const [february] = cohortsFrom(months);
    const wills = funnelOf(february, "wills-trusts");
    // 12 attended out of the 16 whose outcome is known; 4 more are still ahead or unmarked.
    expect(wills.keptRate).toBe(75);
    expect(wills.pending).toBe(4);
    expect(wills.sentence).toBe("12 attended out of 16 with a known outcome. 4 more are still ahead or not marked.");
    // Counted against all twenty confirmed, the same month would read 60%: four calls that have not happened would count as missed.
    expect(Math.round((12 / 20) * 100)).toBe(60);
    const all = funnelOf(february, "all");
    expect(all.steps.map((s) => s.count)).toEqual([41, 33, 18, 5]);
    expect(all.pending).toBe(6);
    expect(all.keptRate).toBe(67);
    expect(all.sentence).toBe("18 attended out of 27 with a known outcome. 6 more are still ahead or not marked.");
    // With nothing waiting the sentence is the plain one.
    expect(funnelOf(cohortsFrom(months)[1], "all").sentence).toBe("22 attended out of 30 confirmed. Review cancellations and missed calls before increasing spend.");
  });

  it("gives no rate, and says why, while no call has an outcome", () => {
    const waiting: Cohort = {
      id: "2027-03",
      label: "March 2027",
      counts: { "wills-trusts": [12, 11, 0, 0], "real-estate": [11, 10, 0, 0], "deed-review": [0, 0, 0, 0], "help-me-choose": [0, 0, 0, 0] },
      pending: { "wills-trusts": 11, "real-estate": 10, "deed-review": 0, "help-me-choose": 0 },
      unmarked: 4,
    };
    const all = funnelOf(waiting, "all");
    expect(all.keptRate).toBeNull();
    expect(all.suppressed).toBe(false);
    expect(all.sentence).toContain("No call from this month has an outcome yet.");
  });

  it("holds back a small topic in a real month exactly as in a sample one", () => {
    const [february] = cohortsFrom(months);
    // Deed review and "not sure yet" are under ten at every step: both are held, so neither can be found by subtraction.
    expect(funnelOf(february, "deed-review").steps.every((s) => s.count === null)).toBe(true);
    expect(funnelOf(february, "deed-review").pending).toBeNull();
    expect(funnelOf(february, "help-me-choose").keptRate).toBeNull();
    for (const held of heldTopics(february.counts)) expect(held.size).not.toBe(1);
  });
});

describe("practice desk: the screens", () => {
  const screens = ["/desk/intake/", "/desk/approvals/", "/desk/insights/"];

  it("keeps every desk screen out of the public page list, the menus and search", () => {
    for (const href of DESK_MENU.map((m) => m.href)) {
      expect(PRIVATE_ROUTES, href).toContain(href);
      expect(PUBLIC_ROUTES.some((r) => r.path === href), href).toBe(false);
      expect(JSON.stringify(NAV), href).not.toContain(`"${href}"`);
      expect(SEARCH_INDEX.some((e) => e.href === href), href).toBe(false);
    }
    for (const href of screens) {
      const page = readFileSync(`src/app${href}page.tsx`, "utf8");
      expect(page, href).toContain("robots: { index: false, follow: false }");
    }
    expect(readFileSync("src/app/robots.ts", "utf8")).toContain("PRIVATE_ROUTES");
  });

  it("gives the three screens their own frame, with the public header and footer stepped aside", () => {
    const chrome = readFileSync("src/components/SiteChrome.tsx", "utf8");
    for (const href of screens) expect(chrome, href).toContain(`"${href.replace(/\/$/, "")}"`);
    const frame = readFileSync("src/components/desk/DeskFrame.tsx", "utf8");
    expect(frame).toContain("Practice desk");
    expect(DESK_MENU.map((m) => m.id)).toEqual(["today", "intake", "approvals", "insights", "model"]);
  });

  it("takes nothing typed, and asks the server two things only: who is signed in, and the firm's counts", () => {
    for (const file of readdirSync("src/components/desk")) {
      const text = readFileSync(path.join("src/components/desk", file), "utf8");
      expect(text, file).not.toMatch(/<input|<textarea|<select|contentEditable|type="file"|FormData/);
      // Nothing is posted, and nothing is kept in the browser.
      expect(text, file).not.toMatch(/XMLHttpRequest|sendBeacon|localStorage|sessionStorage|method:|body:/);
      const asked = Array.from(text.matchAll(/fetch\("([^"]+)"/g)).map((m) => m[1]);
      expect(asked, file).toEqual(file === "Insights.tsx" ? ["/api/desk/status/", "/api/desk/insights/"] : []);
      expect((text.match(/\bfetch\(/g) ?? []).length, file).toBe(asked.length);
    }
  });

  it("labels the sample screens as samples and the live one as live", () => {
    expect(readFileSync("src/components/desk/IntakeReview.tsx", "utf8")).toContain("nothing here is a real person or a real match");
    expect(readFileSync("src/components/desk/Approvals.tsx", "utf8")).toContain("nothing on this page publishes anything");
    expect(readFileSync("src/components/desk/Insights.tsx", "utf8")).toContain("no real month is shown here");
  });
});
