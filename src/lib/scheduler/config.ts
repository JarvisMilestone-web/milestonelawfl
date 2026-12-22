import type { OfficeRules, ServiceRule } from "./types";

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
