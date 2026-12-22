/**
 * Milestone Scheduler · release one · shared types.
 *
 * Times are UTC epoch milliseconds everywhere inside the engine. Office rules
 * are written in office-local wall time (America/New_York) and converted at
 * the edge. Intervals are half-open: [start, end).
 */

export interface Interval {
  start: number;
  end: number;
}

export const overlaps = (a: Interval, b: Interval): boolean =>
  a.start < b.end && b.start < a.end;

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface OfficeRules {
  /** IANA zone the office keeps its hours in. */
  timeZone: string;
  /** Opening windows per weekday (0 = Sunday), as "HH:MM" local wall time. */
  hours: Partial<Record<Weekday, Array<{ open: string; close: string }>>>;
  /** Closed local dates, "YYYY-MM-DD". */
  closures: string[];
}

export interface ServiceRule {
  id: string;
  name: string;
  durationMin: number;
  /** Time reserved after the appointment; counts as occupied. */
  bufferAfterMin: number;
  /** Grid step between offered start times. */
  stepMin: number;
  /** Minimum notice, counted in office-open minutes. */
  noticeBusinessMin: number;
  /** Rolling booking window in days. */
  horizonDays: number;
  /** Eligible resources, in stable allocation order. */
  resourceIds: string[];
}

export interface Slot {
  start: number;
  end: number;
  /** Resources free for the whole occupied interval. */
  resourceIds: string[];
}

export type Language = "en" | "es" | "ru" | "uk";

export type Topic =
  | "wills-trusts"
  | "real-estate"
  | "deed-review"
  | "help-me-choose";

/** The minimum the firm needs to place a call. No case facts, no documents. */
export interface Contact {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  /** A request, not a promise: staff confirm language cover separately. */
  language: Language;
  topic: Topic;
  smsConsent: boolean;
  /** Channel the visitor proved they control. Required to confirm. */
  verifiedChannel: "email" | "sms" | null;
}
