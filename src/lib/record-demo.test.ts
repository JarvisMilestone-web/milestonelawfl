import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  LOG_TEXT,
  RECORD_SAMPLE,
  RECORD_START,
  actionLabel,
  canDo,
  clientCard,
  comparison,
  history,
  isRecorded,
  nextInStory,
  providerCard,
  recordReducer,
  recordSteps,
  staffCard,
} from "./record-demo";
import type { RecordAction, RecordActionType, RecordState } from "./record-demo";
import { PUBLIC_ROUTES } from "./routes";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

const run = (types: RecordActionType[], from: RecordState = RECORD_START) => types.reduce((s, type) => recordReducer(s, { type } as RecordAction), from);

describe("has the deed been recorded: the rules of the example", () => {
  it("starts with a signed, submitted deed and no proof of recording", () => {
    expect(recordSteps(RECORD_START).map((s) => s.state)).toEqual(["done", "done", "now", "later"]);
    expect(clientCard(RECORD_START)).toMatchObject({ n: "02", title: "Waiting for proof", tone: "waiting" });
    expect(isRecorded(RECORD_START)).toBe(false);
    expect(history(RECORD_START)).toEqual([{ n: "01", text: LOG_TEXT.submitted }]);
  });

  it("never lets a signed deed mark itself recorded: without a receipt nothing can be confirmed", () => {
    expect(canDo(RECORD_START, "verify")).toBe(false);
    expect(canDo(RECORD_START, "flag")).toBe(false);
    expect(run(["verify", "flag", "resolve"])).toEqual(RECORD_START);
  });

  it("treats a receipt as evidence, not as proof: the file says recorded only after an attorney's review", () => {
    const receipt = run(["receipt"]);
    expect(receipt.receipt).toBe("office");
    expect(isRecorded(receipt)).toBe(false);
    expect(clientCard(receipt)).toMatchObject({ n: "03", title: "Receipt on file", tone: "review" });
    expect(recordSteps(receipt).map((s) => s.state)).toEqual(["done", "done", "done", "now"]);
    const verified = run(["verify"], receipt);
    expect(isRecorded(verified)).toBe(true);
    expect(clientCard(verified)).toMatchObject({ n: "04", title: "Recorded and verified", tone: "done" });
    expect(recordSteps(verified).every((s) => s.state === "done")).toBe(true);
    expect(staffCard(verified).primary).toBeNull();
  });

  it("holds the file open while the receipt and the deed disagree", () => {
    const flagged = run(["receipt", "flag"]);
    expect(canDo(flagged, "verify")).toBe(false);
    expect(run(["verify"], flagged)).toEqual(flagged);
    expect(isRecorded(flagged)).toBe(false);
    expect(clientCard(flagged)).toMatchObject({ title: "A record needs review", tone: "held" });
    expect(recordSteps(flagged).map((s) => s.state)).toEqual(["done", "done", "held", "later"]);
    expect(staffCard(flagged).primary).toBe("resolve");
    expect(comparison(flagged).verdict).toBe("mismatch");
    expect(comparison(flagged).rows.find((r) => r.label === "Parcel reference")).toMatchObject({
      deed: RECORD_SAMPLE.deed.parcel,
      receipt: RECORD_SAMPLE.receipt.wrongParcel,
      match: false,
    });
    // A corrected receipt settles it; only then can the attorney confirm, and the question is not raised twice.
    const settled = run(["resolve"], flagged);
    expect(comparison(settled).verdict).toBe("match");
    expect(canDo(settled, "flag")).toBe(false);
    expect(canDo(settled, "verify")).toBe(true);
    expect(isRecorded(run(["verify"], settled))).toBe(true);
  });

  it("compares nothing until there is a receipt, and then every line", () => {
    expect(comparison(RECORD_START).verdict).toBe("nothing");
    expect(comparison(RECORD_START).rows.every((r) => r.receipt === null && r.match === null)).toBe(true);
    const receipt = comparison(run(["receipt"]));
    expect(receipt.verdict).toBe("match");
    expect(receipt.rows).toHaveLength(3);
    expect(receipt.rows.every((r) => r.match === true)).toBe(true);
    // The wrong reference differs from the right one, or the example would show nothing.
    expect(RECORD_SAMPLE.receipt.wrongParcel).not.toBe(RECORD_SAMPLE.deed.parcel);
    expect(RECORD_SAMPLE.receipt.wrongParcel).toHaveLength(RECORD_SAMPLE.deed.parcel.length);
  });

  it("keeps the title company out unless the client lets a status through, and lets the client take that back", () => {
    expect(providerCard(RECORD_START)).toMatchObject({ title: "No shared status", action: { type: "allow" } });
    const allowed = run(["allow"]);
    expect(providerCard(allowed)).toMatchObject({ title: "Status only", action: { type: "withdraw" } });
    expect(staffCard(allowed).body).toContain("An attorney still reviews it");
    // A status that arrives from the title company is still only evidence.
    const status = run(["receipt"], allowed);
    expect(status.receipt).toBe("title");
    expect(isRecorded(status)).toBe(false);
    // Withdrawing stops what comes next. It does not take evidence out of the law firm's file.
    const withdrawn = run(["withdraw"], status);
    expect(withdrawn.sharing).toBe(false);
    expect(withdrawn.receipt).toBe("title");
    expect(run(["allow", "allow"]).log.filter((l) => l === "allowed")).toHaveLength(1);
    expect(run(["withdraw"])).toEqual(RECORD_START);
  });

  it("writes down everything that happens, newest first, and nothing that did not", () => {
    const lines = history(run(["allow", "receipt", "flag", "resolve", "verify"]));
    expect(lines.map((l) => l.n)).toEqual(["06", "05", "04", "03", "02", "01"]);
    expect(lines[0].text).toBe(LOG_TEXT.verified);
    expect(lines[5].text).toBe(LOG_TEXT.submitted);
    // A button that cannot be pressed leaves no line.
    expect(history(run(["verify", "resolve", "withdraw"]))).toHaveLength(1);
  });

  it("can always be started again", () => {
    expect(run(["allow", "receipt", "flag", "resolve", "verify", "restart"])).toEqual(RECORD_START);
  });

  it("plays the whole story, the long way round, and stops when it is told", () => {
    let state = RECORD_START;
    const told: RecordActionType[] = [];
    for (let i = 0; i < 10; i++) {
      const next = nextInStory(state);
      if (!next) break;
      expect(canDo(state, next), next).toBe(true);
      told.push(next);
      state = recordReducer(state, { type: next } as RecordAction);
    }
    expect(told).toEqual(["receipt", "flag", "resolve", "verify"]);
    expect(isRecorded(state)).toBe(true);
    expect(nextInStory(state)).toBeNull();
  });

  it("labels each button for the state the file is in", () => {
    expect(actionLabel(RECORD_START, "receipt")).toBe("Add sample receipt");
    expect(actionLabel(run(["allow"]), "receipt")).toBe("Receive sample status");
    expect(actionLabel(run(["receipt"]), "receipt")).toBe("Receipt on file");
    expect(actionLabel(RECORD_START, "verify")).toBe("Confirm attorney review");
    expect(actionLabel(RECORD_START, "flag")).toBe("Flag a mismatch");
    expect(actionLabel(run(["receipt", "flag", "resolve"]), "flag")).toBe("Mismatch settled");
  });
});

describe("has the deed been recorded: the page", () => {
  it("is a public page, findable from the menu, the tools page and search", () => {
    const href = "/tools/deed-recorded/";
    expect(PUBLIC_ROUTES.some((r) => r.path === href)).toBe(true);
    expect(NAV.flatMap((n) => n.items ?? []).some((i) => i.href === href)).toBe(true);
    expect(SEARCH_INDEX.some((e) => e.href === href)).toBe(true);
    expect(readFileSync("src/app/tools/page.tsx", "utf8")).toContain(`href="${href}"`);
  });

  it("says plainly that it is an example, and takes nothing from the visitor", () => {
    const screen = readFileSync("src/components/RecordDemo.tsx", "utf8");
    const page = readFileSync("src/app/tools/deed-recorded/page.tsx", "utf8");
    expect(screen).toContain("A fictional file with sample numbers.");
    expect(screen).toContain("No provider is connected.");
    expect(page).toContain("It is not a search of any property record");
    // No field to type in, no file to choose and nothing sent anywhere.
    for (const text of [screen, page]) {
      expect(text).not.toMatch(/<input|<textarea|<select|type="file"/);
      expect(text).not.toMatch(/\bfetch\(|localStorage|sessionStorage/);
    }
  });

  it("promises nothing about a real recording", () => {
    const words = [...Object.values(LOG_TEXT), ...[RECORD_START, run(["receipt"]), run(["receipt", "flag"]), run(["receipt", "verify"])].flatMap((s) => [clientCard(s).body, staffCard(s).body, providerCard(s).body])].join(" ");
    expect(words).not.toMatch(/guarantee|always|never fails|instantly|automatic/i);
    expect(words).not.toMatch(/\byou (need|should|must)\b/i);
  });
});
