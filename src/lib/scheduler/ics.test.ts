import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { callIcs, icsFileName } from "./ics";

const start = Date.UTC(2027, 0, 12, 15, 30); // 10:30 AM Eastern
const base = { ref: "MM-1042", version: 1, start, durationMin: 20, now: Date.UTC(2026, 11, 22, 18, 0) };

/** Undo the folding, as a calendar program does, and split into properties. */
const unfolded = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n").filter(Boolean);
const value = (ics: string, name: string) => unfolded(ics).find((l) => l.startsWith(`${name}:`))?.slice(name.length + 1);

describe("the calendar file for a booked call", () => {
  it("is one event inside one calendar, with the line endings the format requires", () => {
    const ics = callIcs(base);
    const lines = unfolded(ics);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines[lines.length - 1]).toBe("END:VCALENDAR");
    expect(lines.filter((l) => l === "BEGIN:VEVENT").length).toBe(1);
    expect(lines.filter((l) => l === "END:VEVENT").length).toBe(1);
    expect(value(ics, "VERSION")).toBe("2.0");
    // Every line ends with CR LF, and there is no bare line feed anywhere.
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("starts at the booked time and ends when the call does, in universal time", () => {
    const ics = callIcs(base);
    expect(value(ics, "DTSTART")).toBe("20270112T153000Z");
    expect(value(ics, "DTEND")).toBe("20270112T155000Z");
    expect(value(ics, "DTSTAMP")).toBe("20261222T180000Z");
  });

  it("keeps one id for the booking and counts up when the call is moved", () => {
    const first = callIcs(base);
    const moved = callIcs({ ...base, version: 3, start: start + 86_400_000 });
    expect(value(first, "UID")).toBe("MM-1042@milestonelawfl.com");
    expect(value(moved, "UID")).toBe(value(first, "UID"));
    expect(value(first, "SEQUENCE")).toBe("0");
    expect(value(moved, "SEQUENCE")).toBe("2");
    expect(value(moved, "DTSTART")).toBe("20270113T153000Z");
  });

  it("escapes the commas in the firm's name and the line breaks in the note", () => {
    const ics = callIcs(base);
    expect(value(ics, "SUMMARY")).toBe("Call with Muroff\\, Milestone & Milestone");
    const note = value(ics, "DESCRIPTION") ?? "";
    expect(note).toContain("Reference: MM-1042");
    expect(note).toContain("\\n");
    expect(note).not.toMatch(/[^\\],/);
  });

  it("folds every line to 75 characters or fewer", () => {
    for (const line of callIcs(base).split("\r\n")) expect(line.length, line).toBeLessThanOrEqual(75);
  });

  it("carries a reminder a quarter of an hour before", () => {
    const lines = unfolded(callIcs(base));
    expect(lines).toContain("BEGIN:VALARM");
    expect(lines).toContain("TRIGGER:-PT15M");
  });

  it("says nothing about the visitor, the topic or the private link", () => {
    const ics = callIcs(base).toLowerCase();
    for (const word of ["@example", "manage", "token", "wills", "trust", "deed", "real estate", "topic", "attendee", "organizer", "http"]) {
      expect(ics, word).not.toContain(word);
    }
    // The function cannot be handed contact details at all.
    const source = readFileSync("src/lib/scheduler/ics.ts", "utf8");
    expect(source).not.toMatch(/firstName|lastName|manageToken|contact\b/);
  });

  it("keeps a strange reference out of the id and the file name", () => {
    const ics = callIcs({ ...base, ref: "MM-10\r\n42;X=1/../<b>" });
    expect(value(ics, "UID")).toBe("MM-1042X1b@milestonelawfl.com");
    expect(icsFileName("MM-1042")).toBe("call-MM-1042.ics");
    expect(icsFileName("../../etc/passwd")).toBe("call-etcpasswd.ics");
    expect(icsFileName("")).toBe("call-call.ics");
  });
});
