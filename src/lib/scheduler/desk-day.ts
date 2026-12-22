import { officeWindows } from "./availability";
import type { DeskOverview } from "./desk-types";
import { addDaysToKey, dateKey } from "./time";
import type { Interval } from "./types";
import { overlaps } from "./types";

/**
 * One office day on one line, as the staff desk draws it: every start time
 * the office keeps, and what stands in each.
 *
 * It is worked out from what the desk already read (the hours, the calls, the
 * blocks, the closed dates), so the grid and the lists beside it can never
 * disagree. Nothing here changes the calendar: a click on a time goes to the
 * same block and unblock actions the desk already has, and the database still
 * refuses anything that would displace a call.
 */

const MIN = 60_000;

export type DaySlotState = "open" | "booked" | "blocked" | "past" | "closed";

export interface DaySlot {
  start: number;
  /** The end of the step this start time stands for. */
  end: number;
  state: DaySlotState;
  /** The call in this time, when booked. */
  ref?: string;
  who?: string;
  /** The block over this time, when blocked. Removing it frees all of it. */
  blockId?: string;
  blockStart?: number;
  blockEnd?: number;
  note?: string | null;
}

export interface DeskDay {
  key: string;
  /** The date is closed to online booking. Calls already on it still show. */
  closed: boolean;
  reason: string | null;
  slots: DaySlot[];
  counts: Record<DaySlotState, number>;
}

type Source = Pick<DeskOverview, "now" | "calendar" | "appointments" | "blocks" | "closures">;

export function deskDay(overview: Source, key: string, resourceId: string): DeskDay {
  const { calendar, now } = overview;
  const closure = overview.closures.find((c) => c.date === key);
  // The hours of the day, whether or not it is closed: a closed date can still hold calls booked earlier.
  const windows = officeWindows(key, { timeZone: calendar.timeZone, hours: calendar.hours, closures: [] });
  const duration = calendar.durationMin * MIN;
  const step = calendar.stepMin * MIN;
  const taken = (calendar.durationMin + calendar.bufferAfterMin) * MIN;

  const calls = overview.appointments.filter((a) => a.status === "confirmed" && (a.resourceId === null || a.resourceId === resourceId));
  const blocks = overview.blocks.filter((b) => b.resourceId === resourceId);

  const slots: DaySlot[] = [];
  for (const window of windows) {
    for (let s = window.start; s + duration <= window.end; s += step) {
      const span: Interval = { start: s, end: s + step };
      const call = calls.find((a) => overlaps({ start: a.start, end: a.start + taken }, span));
      const block = blocks.find((b) => overlaps({ start: b.start, end: b.end }, span));
      if (call) {
        slots.push({ ...span, state: "booked", ref: call.ref, who: `${call.firstName} ${call.lastName.slice(0, 1)}.`.trim() });
      } else if (block) {
        slots.push({ ...span, state: "blocked", blockId: block.id, blockStart: block.start, blockEnd: block.end, note: block.note });
      } else if (s < now) {
        slots.push({ ...span, state: "past" });
      } else if (closure) {
        slots.push({ ...span, state: "closed" });
      } else {
        slots.push({ ...span, state: "open" });
      }
    }
  }

  const counts: Record<DaySlotState, number> = { open: 0, booked: 0, blocked: 0, past: 0, closed: 0 };
  for (const slot of slots) counts[slot.state] += 1;
  return { key, closed: Boolean(closure), reason: closure?.reason ?? null, slots, counts };
}

/** The office days the desk offers in its day picker: today onward, days the office keeps hours. */
export function deskDays(overview: Pick<DeskOverview, "now" | "calendar">, count = 14): string[] {
  const { calendar, now } = overview;
  const keys: string[] = [];
  let key = dateKey(now, calendar.timeZone);
  for (let i = 0; i < 60 && keys.length < count; i += 1) {
    if (officeWindows(key, { timeZone: calendar.timeZone, hours: calendar.hours, closures: [] }).length > 0) keys.push(key);
    key = addDaysToKey(key, 1);
  }
  return keys;
}
