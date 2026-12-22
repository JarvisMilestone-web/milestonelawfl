import { addDaysToKey, dateKey, localToUtc, weekdayOfKey } from "./time";
import { overlaps } from "./types";
import type { Interval, OfficeRules, ServiceRule, Slot, Weekday } from "./types";

const MIN = 60_000;
const DAY = 86_400_000;

/** Office-open intervals (UTC) on one local date. Empty when closed. */
export function officeWindows(key: string, office: OfficeRules): Interval[] {
  if (office.closures.includes(key)) return [];
  const [y, m, d] = key.split("-").map(Number);
  const windows = office.hours[weekdayOfKey(key) as Weekday] ?? [];
  return windows.map(({ open, close }) => {
    const [oh, om] = open.split(":").map(Number);
    const [ch, cm] = close.split(":").map(Number);
    return {
      start: localToUtc(y, m, d, oh, om, office.timeZone),
      end: localToUtc(y, m, d, ch, cm, office.timeZone),
    };
  });
}

/** Local date keys from the day of `fromMs` for `days` further days. */
function keysFrom(fromMs: number, days: number, office: OfficeRules): string[] {
  const first = dateKey(fromMs, office.timeZone);
  return Array.from({ length: days + 1 }, (_, i) => addDaysToKey(first, i));
}

/**
 * The instant at which `minutes` of office-open time have passed since
 * `fromMs`. Four business hours from Monday 3 PM is Tuesday 11 AM.
 */
export function addBusinessMinutes(fromMs: number, minutes: number, office: OfficeRules): number {
  let remaining = minutes * MIN;
  let cursor = fromMs;
  for (const key of keysFrom(fromMs, 60, office)) {
    for (const window of officeWindows(key, office)) {
      const start = Math.max(window.start, cursor);
      if (start >= window.end) continue;
      const available = window.end - start;
      if (available >= remaining) return start + remaining;
      remaining -= available;
      cursor = window.end;
    }
  }
  return Number.POSITIVE_INFINITY;
}

/** The interval a booking occupies on its resource: the call plus its buffer. */
export function occupied(start: number, service: ServiceRule): Interval {
  return { start, end: start + (service.durationMin + service.bufferAfterMin) * MIN };
}

/**
 * Every start time the rules allow, before looking at who is busy:
 * on the grid, inside office hours, after the notice period, inside the horizon.
 */
export function candidateStarts(service: ServiceRule, office: OfficeRules, nowMs: number): number[] {
  const earliest = addBusinessMinutes(nowMs, service.noticeBusinessMin, office);
  const horizonEnd = nowMs + service.horizonDays * DAY;
  const duration = service.durationMin * MIN;
  const step = service.stepMin * MIN;
  const starts: number[] = [];
  for (const key of keysFrom(nowMs, service.horizonDays, office)) {
    for (const window of officeWindows(key, office)) {
      for (let s = window.start; s + duration <= window.end; s += step) {
        if (s >= earliest && s <= horizonEnd) starts.push(s);
      }
    }
  }
  return starts;
}

export interface SlotInput {
  service: ServiceRule;
  office: OfficeRules;
  nowMs: number;
  /** Occupied intervals per resource: appointments, live holds, blocks, external busy time. */
  busy: ReadonlyMap<string, readonly Interval[]>;
  /** Resources whose calendar connection is stale; never offered. */
  paused?: ReadonlySet<string>;
}

/** Start times with at least one eligible resource free for the whole occupied interval. */
export function computeSlots({ service, office, nowMs, busy, paused }: SlotInput): Slot[] {
  const slots: Slot[] = [];
  for (const start of candidateStarts(service, office, nowMs)) {
    const need = occupied(start, service);
    const free = service.resourceIds.filter(
      (id) => !paused?.has(id) && !(busy.get(id) ?? []).some((b) => overlaps(b, need)),
    );
    if (free.length > 0) {
      slots.push({ start, end: start + service.durationMin * MIN, resourceIds: free });
    }
  }
  return slots;
}
