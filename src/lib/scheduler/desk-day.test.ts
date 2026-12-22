import { describe, expect, it } from "vitest";
import { INITIAL_CALL, OFFICE } from "./config";
import { deskDay, deskDays } from "./desk-day";
import type { DeskAppointment, DeskOverview } from "./desk-types";
import { formatTime, localToUtc } from "./time";

const TZ = OFFICE.timeZone;
const MONDAY = "2027-01-11";
const at = (h: number, m = 0, d = 11) => localToUtc(2027, 1, d, h, m, TZ);

const call = (ref: string, start: number, resourceId: string | null = "line-a", status: "confirmed" | "cancelled" = "confirmed"): DeskAppointment => ({
  ref,
  status,
  version: 1,
  start,
  resourceId,
  topic: "wills-trusts",
  firstName: "Test",
  lastName: "Visitor",
  phone: "(954) 555-0142",
  email: "test@example.com",
  language: "en",
  createdAt: at(8),
  updatedAt: at(8),
});

const overview = (over: Partial<DeskOverview> = {}): Pick<DeskOverview, "now" | "calendar" | "appointments" | "blocks" | "closures"> => ({
  now: at(8),
  calendar: { timeZone: TZ, hours: OFFICE.hours, durationMin: INITIAL_CALL.durationMin, bufferAfterMin: INITIAL_CALL.bufferAfterMin, stepMin: INITIAL_CALL.stepMin },
  appointments: [],
  blocks: [],
  closures: [],
  ...over,
});

const labels = (day: ReturnType<typeof deskDay>) => day.slots.map((s) => `${formatTime(s.start, TZ)} ${s.state}`);

describe("a day on the staff desk", () => {
  it("lists every start time the office keeps, from nine to the last call at half past four", () => {
    const day = deskDay(overview(), MONDAY, "line-a");
    expect(day.slots.length).toBe(16);
    expect(formatTime(day.slots[0].start, TZ)).toBe("9:00 AM");
    expect(formatTime(day.slots[15].start, TZ)).toBe("4:30 PM");
    expect(day.slots.every((s) => s.state === "open" && s.end - s.start === 30 * 60_000)).toBe(true);
    expect(day.counts).toEqual({ open: 16, booked: 0, blocked: 0, past: 0, closed: 0 });
    expect(day.closed).toBe(false);
  });

  it("shows a booked call in its own time only, with who it is and its reference", () => {
    const day = deskDay(overview({ appointments: [call("MM-1042", at(10))] }), MONDAY, "line-a");
    const booked = day.slots.filter((s) => s.state === "booked");
    expect(booked.map((s) => formatTime(s.start, TZ))).toEqual(["10:00 AM"]);
    expect(booked[0]).toMatchObject({ ref: "MM-1042", who: "Test V." });
    // The call and its ten minutes after end at half past; the next time is free.
    expect(labels(day)).toContain("10:30 AM open");
    expect(labels(day)).toContain("9:30 AM open");
  });

  it("shows blocked time on every start it covers, and which block to remove", () => {
    const day = deskDay(overview({ blocks: [{ id: "b_1", resourceId: "line-a", start: at(13), end: at(15), note: "Court" }] }), MONDAY, "line-a");
    const blocked = day.slots.filter((s) => s.state === "blocked");
    expect(blocked.map((s) => formatTime(s.start, TZ))).toEqual(["1:00 PM", "1:30 PM", "2:00 PM", "2:30 PM"]);
    expect(blocked.every((s) => s.blockId === "b_1" && s.note === "Court" && s.blockStart === at(13) && s.blockEnd === at(15))).toBe(true);
    expect(labels(day)).toContain("3:00 PM open");
    expect(day.counts).toMatchObject({ open: 12, blocked: 4 });
  });

  it("keeps each line's calls and blocks to that line", () => {
    const source = overview({
      appointments: [call("MM-1042", at(10), "line-a")],
      blocks: [{ id: "b_1", resourceId: "line-a", start: at(13), end: at(14), note: null }],
    });
    expect(deskDay(source, MONDAY, "line-b").counts).toEqual({ open: 16, booked: 0, blocked: 0, past: 0, closed: 0 });
    expect(deskDay(source, MONDAY, "line-a").counts).toMatchObject({ booked: 1, blocked: 2 });
  });

  it("does not count a cancelled call, which holds no time", () => {
    const day = deskDay(overview({ appointments: [call("MM-1043", at(11), null, "cancelled")] }), MONDAY, "line-a");
    expect(day.counts.booked).toBe(0);
  });

  it("marks times already gone, but still shows a call booked earlier today", () => {
    const day = deskDay(overview({ now: at(9, 45), appointments: [call("MM-1042", at(9))] }), MONDAY, "line-a");
    expect(labels(day).slice(0, 3)).toEqual(["9:00 AM booked", "9:30 AM past", "10:00 AM open"]);
  });

  it("offers nothing on a closed date, and still shows the calls already on it", () => {
    const day = deskDay(overview({ closures: [{ date: MONDAY, reason: "Office closed" }], appointments: [call("MM-1042", at(10))] }), MONDAY, "line-a");
    expect(day.closed).toBe(true);
    expect(day.reason).toBe("Office closed");
    expect(day.counts).toEqual({ open: 0, booked: 1, blocked: 0, past: 0, closed: 15 });
  });

  it("has no times on a day the office keeps no hours", () => {
    expect(deskDay(overview(), "2027-01-10", "line-a").slots).toEqual([]);
  });
});

describe("the days the desk offers", () => {
  it("starts today and skips days without office hours", () => {
    // Friday 15 January 2027, mid-morning.
    const days = deskDays(overview({ now: at(10, 0, 15) }), 4);
    expect(days).toEqual(["2027-01-15", "2027-01-18", "2027-01-19", "2027-01-20"]);
  });

  it("still lists a closed date, so staff can see and reopen it", () => {
    const days = deskDays(overview({ now: at(10), closures: [{ date: "2027-01-12", reason: null }] } as Partial<DeskOverview>), 3);
    expect(days).toEqual(["2027-01-11", "2027-01-12", "2027-01-13"]);
  });
});
