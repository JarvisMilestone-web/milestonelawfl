/**
 * Time-zone helpers built on Intl only (no dependency).
 *
 * The office keeps hours in one IANA zone. Everything stored or compared is a
 * UTC instant; these helpers convert office wall time to instants and back,
 * and refuse wall times that do not exist (spring-forward gap).
 */

export interface ZonedParts {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
  s: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** Wall-clock parts of a UTC instant in the given zone. */
export function zonedParts(ms: number, timeZone: string): ZonedParts {
  const out: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(new Date(ms))) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return { y: out.year, m: out.month, d: out.day, h: out.hour, min: out.minute, s: out.second };
}

/** Zone offset in minutes (local minus UTC) at a UTC instant. */
function offsetMinutes(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

export class NonexistentLocalTimeError extends Error {
  constructor(label: string) {
    super(`Local time ${label} does not exist in this zone (daylight-saving gap).`);
    this.name = "NonexistentLocalTimeError";
  }
}

/**
 * Every UTC instant that shows the given wall time in the zone:
 * none inside a spring-forward gap, two inside a fall-back hour, else one.
 */
export function localToUtcAll(
  y: number,
  m: number,
  d: number,
  h: number,
  min: number,
  timeZone: string,
): number[] {
  const wall = Date.UTC(y, m - 1, d, h, min);
  const offsets = [
    offsetMinutes(wall - 86_400_000, timeZone),
    offsetMinutes(wall, timeZone),
    offsetMinutes(wall + 86_400_000, timeZone),
  ];
  const matches: number[] = [];
  for (const offset of offsets) {
    const candidate = wall - offset * 60_000;
    const p = zonedParts(candidate, timeZone);
    if (p.y === y && p.m === m && p.d === d && p.h === h && p.min === min && !matches.includes(candidate)) {
      matches.push(candidate);
    }
  }
  return matches.sort((a, b) => a - b);
}

/**
 * The UTC instant of an office wall time. Throws when the wall time does not
 * exist. For a repeated hour it returns the earlier instant; callers that must
 * tell the two apart use localToUtcAll.
 */
export function localToUtc(
  y: number,
  m: number,
  d: number,
  h: number,
  min: number,
  timeZone: string,
): number {
  const all = localToUtcAll(y, m, d, h, min, timeZone);
  if (all.length === 0) {
    const pad = (n: number) => String(n).padStart(2, "0");
    throw new NonexistentLocalTimeError(`${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(min)}`);
  }
  return all[0];
}

/** "YYYY-MM-DD" of a UTC instant in the zone. */
export function dateKey(ms: number, timeZone: string): string {
  const p = zonedParts(ms, timeZone);
  return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** Calendar arithmetic on a date key, independent of any zone. */
export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

/** Weekday (0 = Sunday) of a date key. */
export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** A time such as "10:30 AM" for display in any zone. */
export function formatTime(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}
