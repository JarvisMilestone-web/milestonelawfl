import type { Language, OfficeRules, ServiceRule } from "./types";

/**
 * Release-one defaults.
 *
 * PROPOSED VALUES. The 20-minute phone call is what the current booking widget
 * offers; the buffer, notice, horizon, office hours, closures and the number
 * of attorneys taking calls all need the firm's confirmation before a pilot.
 */

export const OFFICE: OfficeRules = {
  timeZone: "America/New_York",
  hours: {
    1: [{ open: "09:00", close: "17:00" }],
    2: [{ open: "09:00", close: "17:00" }],
    3: [{ open: "09:00", close: "17:00" }],
    4: [{ open: "09:00", close: "17:00" }],
    5: [{ open: "09:00", close: "17:00" }],
  },
  // Evenings and weekends stay closed until explicitly staffed.
  closures: ["2026-12-25", "2027-01-01"],
};

export const INITIAL_CALL: ServiceRule = {
  id: "initial-call",
  name: "Free initial attorney call",
  durationMin: 20,
  bufferAfterMin: 10,
  stepMin: 30,
  noticeBusinessMin: 4 * 60,
  horizonDays: 21,
  resourceIds: ["attorney-1", "attorney-2"],
};

/** A visitor's hold on a time while they enter and verify contact details. */
export const HOLD_TTL_MS = 5 * 60 * 1000;

/**
 * Text-message reminders are not built: there is no text provider and no
 * opt-out handling. While this is false the booking page does not offer a
 * text reminder and the API ignores a request for one, so nobody is promised
 * a message that cannot be sent. Turn it on only together with a sender.
 */
export const TEXT_REMINDERS_ENABLED = false;

/** How the firm signs its messages. The same details the site already shows. */
export const FIRM = {
  name: "Muroff, Milestone & Milestone, P.A.",
  shortName: "Muroff, Milestone & Milestone",
  tagline: "Attorneys at Law · Since 1980",
  address: "100 North Federal Highway, Suite 200, Hallandale Beach, FL",
  phones: { broward: "954.454.4522", miamiDade: "305.682.2324" },
} as const;

/**
 * The languages the firm's staff speak: English, Russian and Ukrainian.
 *
 * This list is what the website shows and what booking and callback requests
 * accept. Spanish is not offered. (The Language type and the database still
 * recognise "es", so nothing stored earlier becomes invalid.)
 */
export const OFFERED_LANGUAGES: readonly Language[] = ["en", "ru", "uk"];

/**
 * Languages whose email copy the firm has read and approved.
 *
 * Spanish, Russian and Ukrainian copy exists in emails.ts as DRAFTS written
 * for review. Until a fluent reader at the firm approves a language and it is
 * added here, a visitor who asked for it receives the English email.
 */
export const REVIEWED_EMAIL_LANGUAGES: readonly Language[] = ["en"];
