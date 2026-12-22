import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FEES } from "./fees";
import {
  DRAFT_NOTES,
  QUESTIONS,
  REPLIES,
  ROLES,
  SAMPLE,
  SIGNING_CHECKS,
  START,
  VIEWS,
  activity,
  canOpen,
  deedHistory,
  homeView,
  keptQuestions,
  nextStep,
  parsePortal,
  portalReducer,
  progressOf,
  stages,
} from "./portal-sample";
import type { PortalAction, PortalState } from "./portal-sample";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "./routes";
import { NAV } from "./site";

const run = (actions: PortalAction[], from: PortalState = START) => actions.reduce(portalReducer, from);
const accepted = run([{ type: "accept" }]);

describe("the portal preview: what a client can do, and in what order", () => {
  it("opens only the engagement, the session and help until the engagement is accepted", () => {
    expect(homeView(START)).toBe("fees");
    expect(VIEWS.filter((v) => canOpen(START, v.id)).map((v) => v.id)).toEqual(["fees", "session", "help"]);
    expect(homeView(accepted)).toBe("overview");
    expect(VIEWS.every((v) => canOpen(accepted, v.id))).toBe(true);
  });

  it("does nothing to the matter before the engagement is accepted", () => {
    const tried = run([
      { type: "send-deed" },
      { type: "next-note" },
      { type: "keep", id: "note-representative" },
      { type: "prefer", id: "morning" },
      { type: "reply", id: "found" },
      { type: "ready", id: "final" },
    ]);
    expect(tried).toEqual(START);
  });

  it("walks the matter forward one step at a time", () => {
    let s = START;
    expect(nextStep(s).view).toBe("fees");

    s = portalReducer(s, { type: "accept" });
    expect(nextStep(s)).toMatchObject({ title: "Share the current deed.", view: "documents", yours: true });

    // The team cannot review a copy that has not been sent.
    expect(portalReducer(s, { type: "deed-reviewed" })).toEqual(s);

    s = portalReducer(s, { type: "send-deed" });
    expect(nextStep(s)).toMatchObject({ view: "documents", yours: false });
    expect(portalReducer(s, { type: "send-deed" })).toEqual(s);

    s = portalReducer(s, { type: "deed-reviewed" });
    expect(nextStep(s)).toMatchObject({ view: "review", yours: true });

    for (let i = 0; i < DRAFT_NOTES.length; i += 1) {
      expect(s.notesDone).toBe(false);
      expect(s.note).toBe(i);
      s = portalReducer(s, { type: "next-note" });
    }
    expect(s).toMatchObject({ notesDone: true, note: 0 });
    expect(nextStep(s).title).toBe("Check the people in your plan.");

    s = portalReducer(s, { type: "role", id: "health" });
    expect(s).toMatchObject({ role: "health", peopleSeen: true });
    expect(nextStep(s)).toMatchObject({ view: "meetings", yours: true });

    s = portalReducer(s, { type: "prefer", id: "afternoon" });
    expect(nextStep(s)).toMatchObject({ view: "meetings", yours: false });
    expect(progressOf(s)).toBe(1);
  });

  it("shows progress that only ever moves forward along that path", () => {
    const path: PortalAction[] = [
      { type: "accept" },
      { type: "send-deed" },
      { type: "deed-reviewed" },
      { type: "next-note" },
      { type: "next-note" },
      { type: "next-note" },
      { type: "role", id: "estate" },
      { type: "prefer", id: "first" },
    ];
    let s = START;
    let last = progressOf(s);
    expect(last).toBe(0);
    for (const action of path) {
      s = portalReducer(s, action);
      expect(progressOf(s)).toBeGreaterThanOrEqual(last);
      last = progressOf(s);
      // Exactly one stage, or none, is the current one.
      expect(stages(s).filter((x) => x.state === "now").length).toBeLessThanOrEqual(1);
    }
    expect(last).toBe(1);
  });

  it("keeps the deed's history in order and adds to it as the copy moves", () => {
    expect(deedHistory(accepted).map((l) => l.sub)).toEqual(["Upload receipt only", "Page 2 missing", "Waiting on you"]);
    const sent = run([{ type: "send-deed" }], accepted);
    expect(deedHistory(sent).slice(-2).map((l) => `${l.title}: ${l.sub}`)).toEqual(["Copy 2 received: Upload receipt only", "Team review: In progress"]);
    const reviewed = run([{ type: "deed-reviewed" }], sent);
    expect(deedHistory(reviewed).slice(-1)[0]).toMatchObject({ title: "Team review", sub: "All pages present", state: "done" });
    expect(deedHistory(reviewed).filter((l) => l.state === "now")).toEqual([]);
  });

  it("keeps and drops questions, and lists them with where they came from", () => {
    let s = run([{ type: "keep", id: "note-guardian" }, { type: "keep", id: "role-financial" }], accepted);
    expect(keptQuestions(s).map((q) => q.id)).toEqual(["note-guardian", "role-financial"]);
    expect(keptQuestions(s)[0].from).toBe("Attorney note · paragraph 4");
    s = portalReducer(s, { type: "keep", id: "note-guardian" });
    expect(keptQuestions(s).map((q) => q.id)).toEqual(["role-financial"]);
    // An id the preview does not offer is ignored.
    expect(portalReducer(s, { type: "keep", id: "my own words" })).toEqual(s);
    expect(portalReducer(s, { type: "revise", id: "nope" })).toEqual(s);
    expect(portalReducer(s, { type: "ready", id: "nope" })).toEqual(s);
  });

  it("sends each prepared reply once, in the order chosen", () => {
    const s = run([{ type: "reply", id: "help" }, { type: "reply", id: "found" }, { type: "reply", id: "help" }, { type: "reply", id: "typed text" }], accepted);
    expect(s.replies).toEqual(["help", "found"]);
  });

  it("puts the newest activity first and always points at a screen that exists", () => {
    const done = run([{ type: "send-deed" }, { type: "deed-reviewed" }, { type: "prefer", id: "morning" }], accepted);
    expect(activity(done).map((a) => a.id)).toEqual(["signing", "deed-ok", "letter", "message"]);
    expect(activity(START).map((a) => a.id)).toEqual(["message"]);
    const views = VIEWS.map((v) => v.id);
    for (const a of activity(done)) expect(views).toContain(a.view);
  });

  it("starts again from the invitation", () => {
    const far = run([{ type: "send-deed" }, { type: "keep", id: "note-guardian" }, { type: "prefer", id: "morning" }], accepted);
    expect(portalReducer(far, { type: "reset" })).toEqual(START);
  });
});

describe("the portal preview: what the browser tab keeps", () => {
  it("starts from the invitation when nothing usable was kept", () => {
    for (const value of [null, undefined, "accepted", 3, [], { accepted: "yes" }, { deed: "reviewed" }]) expect(parsePortal(value)).toEqual(START);
  });

  it("reads back a real state exactly", () => {
    const far = run([{ type: "send-deed" }, { type: "deed-reviewed" }, { type: "next-note" }, { type: "keep", id: "note-guardian" }, { type: "ready", id: "final" }, { type: "reply", id: "call" }], accepted);
    expect(parsePortal(JSON.parse(JSON.stringify(far)))).toEqual(far);
  });

  it("drops anything that is not one of the preview's own values", () => {
    const kept = parsePortal({
      accepted: true,
      deed: "shredded",
      note: 99,
      kept: ["note-guardian", "my SSN is 000", 7],
      revisions: ["representative", "<script>"],
      role: "astronaut",
      ready: ["final", "passport number"],
      preference: "midnight",
      replies: ["found", "typed text"],
      extra: "a visitor's own words",
    });
    expect(kept).toEqual({ ...START, accepted: true, kept: ["note-guardian"], revisions: ["representative"], ready: ["final"], replies: ["found"] });
    expect(JSON.stringify(kept)).not.toMatch(/SSN|script|passport|own words|typed/);
  });
});

describe("the portal preview: what it shows", () => {
  const files = readdirSync("src/components/portal").map((f) => path.join("src/components/portal", f));
  const source = [...files, "src/app/portal/page.tsx", "src/app/portal/sample/page.tsx"].map((f) => readFileSync(f, "utf8")).join("\n");

  it("has nowhere to type and no file to choose, so nothing private can enter it", () => {
    expect(source).not.toMatch(/<input|<textarea|<select|contentEditable|type="file"|FormData|FileReader/);
    // It talks to no server at all.
    expect(source).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|\/api\//);
  });

  it("says it is a preview wherever a visitor enters or works", () => {
    const welcome = readFileSync("src/app/portal/page.tsx", "utf8");
    expect(welcome).toContain("Sample invitation");
    expect(welcome).toContain("fictional client");
    expect(welcome).toContain("not open to clients yet");
    const frame = readFileSync("src/components/portal/PortalApp.tsx", "utf8");
    expect(frame).toContain("A sample matter with fictional people. Nothing you do here is saved or sent to the firm.");
    const views = readFileSync("src/components/portal/PortalViews.tsx", "utf8");
    expect(views).toContain("Fictional wording");
    expect(views).toContain("Sample only");
  });

  it("quotes its fee from the published register, never a typed figure", () => {
    expect(FEES.some((f) => f.id === SAMPLE.feeId)).toBe(true);
    expect(source).not.toMatch(/\$\s?\d/);
  });

  it("uses first names only for the fictional people, and each id once", () => {
    const names = ROLES.flatMap((r) => [r.primary, r.backup]);
    for (const n of names) expect(n).toMatch(/^[A-Z][a-z]+$/);
    for (const list of [DRAFT_NOTES, ROLES, SIGNING_CHECKS, REPLIES, QUESTIONS, VIEWS]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    // Each note marks exactly one line of its passage.
    for (const n of DRAFT_NOTES) expect(n.lines.filter((l) => l.marked).length).toBe(1);
  });

  it("is in the menu and the page list, with the sample itself kept from search engines", () => {
    expect(NAV.some((n) => n.href === "/portal/")).toBe(true);
    expect(PUBLIC_ROUTES.some((r) => r.path === "/portal/")).toBe(true);
    expect(PRIVATE_ROUTES).toContain("/portal/sample/");
    expect(readFileSync("src/app/portal/sample/page.tsx", "utf8")).toContain("robots: { index: false, follow: false }");
    // The public header and footer step aside only inside the sample.
    expect(readFileSync("src/components/SiteChrome.tsx", "utf8")).toContain('OWN_FRAME = "/portal/sample"');
  });
});
