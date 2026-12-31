import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FEES } from "./fees";
import {
  ASSETS,
  CHANGES,
  DRAFT_NOTES,
  GUIDE_QUESTIONS,
  PARCEL,
  PERMISSION_TERMS,
  QUESTIONS,
  REPLIES,
  ROLES,
  SAMPLE,
  SHARING_ROWS,
  SIGNING_CHECKS,
  START,
  SUBVIEWS,
  SUCCESSOR_ASK,
  SUCCESSOR_CHECKS,
  VIEWS,
  activity,
  assetStatus,
  canOpen,
  checkinNotice,
  deedHistory,
  evidenceRows,
  fundingSummary,
  homeView,
  isView,
  keptQuestions,
  legalTimeline,
  nextAsset,
  nextStep,
  parentOf,
  parsePortal,
  permissionNotice,
  portalReducer,
  progressOf,
  recordHistory,
  settlementTimeline,
  stages,
  trackerNotice,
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
    const views = [...VIEWS, ...SUBVIEWS].map((v) => v.id);
    for (const a of activity(done)) expect(views).toContain(a.view);
    // A record that arrives, and one that is settled, each go to the top with the screen that explains them.
    const differs = run([{ type: "title-allow" }, { type: "record-arrives" }], done);
    expect(activity(differs)[0]).toMatchObject({ id: "record-review", view: "record" });
    expect(activity(run([{ type: "record-settled" }], differs))[0]).toMatchObject({ id: "record-ok", view: "timelines" });
    for (const a of activity(differs)) expect(views).toContain(a.view);
  });

  it("starts again from the invitation", () => {
    const far = run([{ type: "send-deed" }, { type: "keep", id: "note-guardian" }, { type: "prefer", id: "morning" }], accepted);
    expect(portalReducer(far, { type: "reset" })).toEqual(START);
  });
});

describe("the portal preview: the later screens", () => {
  it("opens each later screen from a menu entry that exists, and only after the engagement", () => {
    const menu = VIEWS.map((v) => v.id);
    expect(SUBVIEWS.map((s) => s.id)).toEqual(["permission", "timelines", "record", "successor", "funding", "checkin"]);
    for (const sub of SUBVIEWS) {
      expect(menu, sub.id).toContain(sub.parent);
      expect(menu, sub.id).not.toContain(sub.id);
      expect(isView(sub.id)).toBe(true);
      expect(parentOf(sub.id)).toBe(sub.parent);
      expect(canOpen(START, sub.id)).toBe(false);
      expect(canOpen(accepted, sub.id)).toBe(true);
    }
    expect(parentOf("overview")).toBe("overview");
    expect(isView("wire-instructions")).toBe(false);
    const ids = [...VIEWS, ...SUBVIEWS].map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("shares nothing with the title company until the client allows one request", () => {
    expect(accepted.title).toBe("unasked");
    expect(permissionNotice(accepted).text).toBe("No information sent.");
    expect(settlementTimeline(accepted)).toBeNull();
    // Nothing can arrive from a company that was never asked.
    expect(run([{ type: "record-arrives" }], accepted)).toEqual(accepted);
    const separate = run([{ type: "title-separate" }], accepted);
    expect(separate.title).toBe("separate");
    expect(permissionNotice(separate).text).toContain("No information sent.");
    expect(settlementTimeline(separate)).toBeNull();
    expect(run([{ type: "record-arrives" }], separate)).toEqual(separate);
    // Before the engagement is accepted, none of it does anything.
    expect(run([{ type: "title-allow" }, { type: "record-arrives" }, { type: "bank-sent" }, { type: "successor-ask" }, { type: "reminders", value: "off" }])).toEqual(START);
  });

  it("sends one request when allowed, shows the title company's side, and lets the client take it back", () => {
    const allowed = run([{ type: "title-allow" }], accepted);
    expect(permissionNotice(allowed)).toMatchObject({ tone: "sent" });
    expect(settlementTimeline(allowed)?.map((s) => s.status)).toEqual(["Reported by Title", "Reference pending", "No verified record yet"]);
    expect(run([{ type: "title-allow" }], allowed)).toEqual(allowed);
    // "Keep separate" is not how an allowed request is undone; revoking is.
    expect(run([{ type: "title-separate" }], allowed)).toEqual(allowed);
    const revoked = run([{ type: "title-revoke" }], allowed);
    expect(revoked.title).toBe("revoked");
    // Revoking stops what comes next: no status arrives afterwards, and the title company's side closes again.
    expect(run([{ type: "record-arrives" }], revoked)).toEqual(revoked);
    expect(settlementTimeline(revoked)).toBeNull();
    expect(run([{ type: "title-revoke" }], accepted)).toEqual(accepted);
  });

  it("never marks the home recorded on a signature, and holds a record whose reference differs", () => {
    const allowed = run([{ type: "title-allow" }], accepted);
    expect(trackerNotice(allowed)).toEqual({ lead: "Pending evidence.", text: "A signed document alone cannot switch this tracker to recorded.", tone: "amber" });
    expect(legalTimeline(allowed)[2]).toMatchObject({ status: "Await recording evidence", state: "now" });
    // The office cannot settle a record that has not arrived.
    expect(run([{ type: "record-settled" }], allowed)).toEqual(allowed);

    const differs = run([{ type: "record-arrives" }], allowed);
    expect(differs.record).toBe("differs");
    expect(trackerNotice(differs).tone).toBe("amber");
    expect(legalTimeline(differs)[2].state).toBe("now");
    expect(settlementTimeline(differs)?.[2]).toMatchObject({ status: "Held: the references differ", state: "now" });
    expect(evidenceRows(differs).map((r) => r.sub)).toEqual([`Sample parcel ending in ${PARCEL.expected}`, `Sample parcel ending in ${PARCEL.incoming}`, "Submitted for recording"]);
    expect(PARCEL.expected).not.toBe(PARCEL.incoming);
    expect(run([{ type: "record-arrives" }], differs)).toEqual(differs);

    const settled = run([{ type: "record-settled" }], differs);
    expect(trackerNotice(settled)).toMatchObject({ lead: "Recorded.", tone: "teal" });
    expect(legalTimeline(settled).every((s) => s.state === "done")).toBe(true);
    expect(settlementTimeline(settled)?.every((s) => s.state === "done")).toBe(true);
    expect(evidenceRows(settled)[1].sub).toBe(`Sample parcel ending in ${PARCEL.expected}`);
    expect(recordHistory(settled).map((l) => l.title)).toEqual(["Deed signed", "Submitted for recording", "A record arrived", "The office checked the source", "Recording confirmed"]);
    expect(recordHistory(differs).filter((l) => l.state === "now")).toHaveLength(1);
    expect(recordHistory(accepted)).toHaveLength(2);
  });

  it("keeps a record the law firm already holds when the client revokes, and still settles it", () => {
    const held = run([{ type: "title-allow" }, { type: "record-arrives" }, { type: "title-revoke" }], accepted);
    expect(held).toMatchObject({ title: "revoked", record: "differs" });
    expect(settlementTimeline(held)).not.toBeNull();
    expect(run([{ type: "record-settled" }], held).record).toBe("verified");
  });

  it("verifies an asset only on its own reviewed evidence, never because a trust was signed", () => {
    expect(ASSETS.map((a) => a.id)).toEqual(["home", "bank", "beneficiary"]);
    expect(fundingSummary(accepted)).toEqual({ done: 1, total: 3, text: "1 of 3 items has reviewed evidence." });
    expect(ASSETS.map((a) => assetStatus(accepted, a.id).badge)).toEqual(["Verified", "Waiting", "Review"]);
    // The attorney cannot review a letter that has not arrived.
    expect(run([{ type: "bank-verified" }], accepted)).toEqual(accepted);
    const sent = run([{ type: "bank-sent" }], accepted);
    expect(assetStatus(sent, "bank")).toMatchObject({ badge: "Received", verified: false });
    // A letter received is not a letter reviewed.
    expect(fundingSummary(sent).done).toBe(1);
    const read = run([{ type: "bank-verified" }], sent);
    expect(fundingSummary(read).text).toBe("2 of 3 items have reviewed evidence.");
    // A beneficiary form is reviewed with an attorney; nothing the client presses verifies it.
    expect(assetStatus(read, "beneficiary").verified).toBe(false);
    expect(assetStatus(read, "beneficiary").next).toContain("reviewed, not retitled");
    const asked = run([{ type: "keep", id: "asset-beneficiary" }], read);
    expect(keptQuestions(asked).map((q) => q.from)).toEqual(["Funding review · Beneficiary designation"]);
    expect(assetStatus(asked, "beneficiary").verified).toBe(false);
  });

  it("walks to the next asset that still needs something", () => {
    expect(nextAsset(accepted)).toBe("bank");
    const bank = run([{ type: "asset", id: "bank" }], accepted);
    expect(bank.asset).toBe("bank");
    expect(nextAsset(bank)).toBe("beneficiary");
    expect(nextAsset(run([{ type: "asset", id: "beneficiary" }], accepted))).toBe("bank");
    const read = run([{ type: "bank-sent" }, { type: "bank-verified" }, { type: "asset", id: "beneficiary" }], accepted);
    // Only the form is left, and it is the one already open.
    expect(nextAsset(read)).toBe("beneficiary");
    expect(run([{ type: "asset", id: "yacht" as never }], accepted)).toEqual(accepted);
  });

  it("asks the office about the trustee guide once, in prepared words, and invites no one", () => {
    const asked = run([{ type: "successor-ask" }], accepted);
    expect(asked.successorAsked).toBe(true);
    expect(run([{ type: "successor-ask" }], asked)).toEqual(asked);
    expect(SUCCESSOR_ASK.endsWith(".")).toBe(true);
    expect(SUCCESSOR_CHECKS.map((c) => c.id)).toEqual(["eligibility", "recipient", "terms"]);
    for (const q of GUIDE_QUESTIONS) expect(q.endsWith("?"), q).toBe(true);
    const views = readFileSync("src/components/portal/PortalMore.tsx", "utf8");
    expect(views).toContain("No invitation has been sent.");
    expect(views).toContain("No trust documents, asset values or contact details are sent by");
  });

  it("opens one question for one change in the yearly check-in, and rewrites nothing", () => {
    expect(checkinNotice(accepted)).toContain("One change opens one question.");
    const moved = run([{ type: "keep", id: "change-home" }], accepted);
    expect(keptQuestions(moved).map((q) => q.from)).toEqual(["A year in review"]);
    expect(checkinNotice(moved)).toBe("One question is on your list for a review call.");
    expect(checkinNotice(run([{ type: "keep", id: "change-family" }], moved))).toBe("Two questions are on your list for a review call.");
    // "Everything feels current" takes this year's questions off the list, and leaves the others alone.
    const quiet = run([{ type: "keep", id: "note-guardian" }, { type: "reminders", value: "skipped" }], moved);
    expect(quiet.kept).toEqual(["note-guardian"]);
    expect(checkinNotice(quiet)).toContain("Skipped for this year.");
    expect(checkinNotice(run([{ type: "reminders", value: "off" }], accepted))).toContain("reminders are off");
    // Naming a change afterwards is asking for a review, so the check-in is on again.
    expect(run([{ type: "keep", id: "change-family" }], quiet).reminders).toBe("on");
    expect(run([{ type: "reminders", value: "weekly" as never }], accepted)).toEqual(accepted);
  });

  it("words every new question as a question, and never as advice", () => {
    for (const q of QUESTIONS) expect(q.text.trim().endsWith("?"), q.id).toBe(true);
    const words = [
      ...SHARING_ROWS.flatMap((r) => [r.title, r.sub, r.detail]),
      ...PERMISSION_TERMS.flatMap((t) => [t.title, t.sub]),
      ...SUCCESSOR_CHECKS.flatMap((c) => [c.title, c.sub, c.detail]),
      ...GUIDE_QUESTIONS,
      ...CHANGES.flatMap((c) => [c.title, c.sub, c.question]),
      ...ASSETS.flatMap((a) => [a.name, a.evidence, assetStatus(accepted, a.id).sub, assetStatus(accepted, a.id).next]),
    ].join(" ");
    expect(words).not.toMatch(/\byou (need|should|must)\b/i);
    expect(words).not.toMatch(/guarantee|avoid probate|save (on )?tax|protects? your assets/i);
    expect(words).not.toMatch(/account number|social security|date of birth|wire/i);
  });
});

describe("the portal preview: what the browser tab keeps", () => {
  it("starts from the invitation when nothing usable was kept", () => {
    for (const value of [null, undefined, "accepted", 3, [], { accepted: "yes" }, { deed: "reviewed" }]) expect(parsePortal(value)).toEqual(START);
  });

  it("reads back a real state exactly", () => {
    const far = run([{ type: "send-deed" }, { type: "deed-reviewed" }, { type: "next-note" }, { type: "keep", id: "note-guardian" }, { type: "ready", id: "final" }, { type: "reply", id: "call" }], accepted);
    expect(parsePortal(JSON.parse(JSON.stringify(far)))).toEqual(far);
    const later = run(
      [{ type: "title-allow" }, { type: "record-arrives" }, { type: "title-revoke" }, { type: "asset", id: "bank" }, { type: "bank-sent" }, { type: "successor-ask" }, { type: "keep", id: "change-home" }, { type: "reminders", value: "on" }],
      far,
    );
    expect(parsePortal(JSON.parse(JSON.stringify(later)))).toEqual(later);
  });

  it("will not read back a record from a title company that was never asked", () => {
    const forged = parsePortal({ accepted: true, title: "unasked", record: "verified", bank: "audited", asset: "yacht", reminders: "hourly", successorAsked: "yes" });
    expect(forged).toEqual({ ...START, accepted: true });
    expect(parsePortal({ accepted: true, title: "separate", record: "differs" }).record).toBe("pending");
    expect(parsePortal({ accepted: true, title: "revoked", record: "differs" }).record).toBe("differs");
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
