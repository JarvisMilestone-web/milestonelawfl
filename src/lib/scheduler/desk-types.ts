import type { JobKind } from "./ledger";
import type { Language, OfficeRules, Topic } from "./types";

/**
 * What the staff desk reads and does. These shapes are the same whether the
 * ledger behind them is the database or the in-memory one.
 *
 * Unlike everything a visitor can reach, the desk shows contact details. It is
 * only ever served to a signed-in member of staff.
 */

export type CallbackStatus = "open" | "assigned" | "done";

export interface DeskAppointment {
  ref: string;
  status: "confirmed" | "cancelled";
  version: number;
  start: number;
  /** The line the call is on. Null once the call is cancelled, when it holds no time. */
  resourceId: string | null;
  topic: Topic;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  language: Language;
  createdAt: number;
  updatedAt: number;
}

export interface DeskCallback {
  ref: string;
  firstName: string;
  phone: string;
  language: Language;
  topic: Topic;
  status: CallbackStatus;
  /** The member of staff who took it. */
  owner: string | null;
  createdAt: number;
}

/** A visitor's email that could not be delivered after every retry. */
export interface DeskFailedNotice {
  ref: string;
  kind: JobKind;
  firstName: string;
  phone: string;
  start: number;
}

export interface DeskResource {
  id: string;
  name: string;
  active: boolean;
  syncState: "ok" | "stale";
}

export interface DeskBlock {
  id: string;
  resourceId: string;
  start: number;
  end: number;
  note: string | null;
}

export interface DeskClosure {
  /** Office date, "YYYY-MM-DD". */
  date: string;
  reason: string | null;
}

/** What the desk needs to draw a day: the office's hours and the shape of a call. */
export interface DeskCalendar {
  timeZone: string;
  /** Opening windows per weekday (0 = Sunday), as "HH:MM" office time. */
  hours: OfficeRules["hours"];
  /** Length of a call, the time kept free after it, and the gap between start times, in minutes. */
  durationMin: number;
  bufferAfterMin: number;
  stepMin: number;
}

export interface DeskOverview {
  now: number;
  calendar: DeskCalendar;
  appointments: DeskAppointment[];
  callbacks: DeskCallback[];
  failedNotices: DeskFailedNotice[];
  /** Notices to the office itself that could not be delivered. */
  officeFailed: number;
  resources: DeskResource[];
  blocks: DeskBlock[];
  closures: DeskClosure[];
}

/** What became of a call once its time had passed. "Engaged" means it was held and led to an engagement. */
export type CallOutcome = "held" | "missed" | "engaged";

/**
 * A call whose time has passed, for marking what became of it. It carries no
 * phone number and no email address: the desk only needs to recognise the call.
 */
export interface DeskPastCall {
  ref: string;
  start: number;
  topic: Topic;
  firstName: string;
  lastName: string;
  outcome: CallOutcome | null;
  /** The member of staff who marked it, and when. */
  outcomeBy: string | null;
  outcomeAt: number | null;
}

export type DeskOutcomeResult = { ok: true; outcome: CallOutcome | null } | { ok: false; reason: "invalid" | "not-found" | "cancelled" | "not-yet" };

/** One step count for each of: started booking, confirmed, attended, engaged. */
export type FunnelCounts = [number, number, number, number];

/**
 * One office month of bookings, counted by the topic the visitor chose.
 * Counts only: no name, number, address or reference is in it.
 */
export interface InsightMonth {
  /** The office month the bookings were made in, "YYYY-MM". */
  month: string;
  counts: Record<Topic, FunnelCounts>;
  /** Per topic: confirmed calls with no outcome yet, because they are still ahead or have not been marked. */
  pending: Record<Topic, number>;
  /** Calls from this month whose time has passed and that nobody has marked. */
  unmarked: number;
}

export interface DeskInsights {
  now: number;
  /** Newest month first. A month with no bookings and no starts is left out. */
  months: InsightMonth[];
}

export type DeskCallbackResult = { ok: true; status: CallbackStatus; owner: string | null } | { ok: false; reason: "not-found" | "invalid" };

export type DeskBlockResult = { ok: true; id: string } | { ok: false; reason: "invalid" | "not-found" | "has-booking" | "held"; refs?: string[] };

export type DeskClosureResult = { ok: true; booked: string[] } | { ok: false; reason: "invalid" | "not-found" };
