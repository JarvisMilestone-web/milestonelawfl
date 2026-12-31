import type { CallOutcome } from "./desk-types";
import type { MemoryLedger } from "./ledger";
import type { Contact, Topic } from "./types";

/**
 * Fictional past calls for the demonstration ledger.
 *
 * In the demonstration a visitor can only book a call that is still ahead, so
 * the desk's "After the call" section and the Insights funnel would stay empty
 * for days. Setting SCHEDULER_DEMO_SEED=1 starts the in-memory ledger with
 * three months of made-up calls instead, so both can be tried at once.
 *
 * It is never used on the real ledger: runtime.ts calls it only when it has
 * just created the in-memory one. Every person here is invented; the phone
 * numbers are from the range set aside for fiction and the addresses are at
 * example.com.
 */

const DAY = 86_400_000;
const HOUR = 3_600_000;

const PEOPLE: readonly [string, string][] = [
  ["Jamie", "Example"],
  ["Robin", "Sample"],
  ["Casey", "Specimen"],
  ["Morgan", "Example"],
  ["Riley", "Sample"],
  ["Jordan", "Specimen"],
  ["Avery", "Example"],
  ["Quinn", "Sample"],
];

/** Topics in the proportion a small firm might see: mostly wills and trusts. */
const TOPIC_CYCLE: readonly Topic[] = ["wills-trusts", "real-estate", "wills-trusts", "deed-review", "wills-trusts", "real-estate", "wills-trusts", "help-me-choose"];

function person(n: number, topic: Topic): Contact {
  const [firstName, lastName] = PEOPLE[n % PEOPLE.length];
  return {
    firstName,
    lastName,
    phone: `(954) 555-01${String(10 + (n % 80)).padStart(2, "0")}`,
    email: `${firstName.toLowerCase()}.${n}@example.com`,
    language: "en",
    topic,
    smsConsent: false,
    verifiedChannel: "email",
  };
}

interface MonthPlan {
  /** How many days before now the month's calls are centred on. */
  back: number;
  /** One entry per booked call: what became of it, or null for a call nobody has marked. */
  outcomes: readonly (CallOutcome | null)[];
  /** Visitors who held a time and booked nothing. */
  startsOnly: number;
}

/** Newest first. The latest month leaves a few calls unmarked, which is what a real desk looks like on a Monday. */
const PLAN: readonly MonthPlan[] = [
  { back: 4, outcomes: [null, null, null, "held", "held", "engaged", "missed", "held"], startsOnly: 5 },
  { back: 34, outcomes: ["held", "held", "engaged", "missed", "held", "held", "engaged", "held", "missed", "held", "held", "engaged", "held", "missed", "held", "held"], startsOnly: 11 },
  { back: 64, outcomes: ["held", "missed", "held", "engaged", "held", "missed", "held", "held", "missed", "held", "engaged", "held"], startsOnly: 9 },
];

/** Fill a fresh demonstration ledger. Returns how many calls it added. */
export function seedDemo(ledger: MemoryLedger, now: number): number {
  let n = 0;
  for (const month of PLAN) {
    month.outcomes.forEach((outcome, i) => {
      const topic = TOPIC_CYCLE[n % TOPIC_CYCLE.length];
      // Spread the calls over about ten days, each an hour or more in the past.
      const start = now - month.back * DAY - (i % 10) * DAY - HOUR - (i % 3) * HOUR;
      ledger.addPastCall({ start, createdAt: start - 3 * DAY, contact: person(n, topic), ...(outcome ? { outcome } : {}) });
      n += 1;
    });
    for (let i = 0; i < month.startsOnly; i += 1) {
      const at = now - month.back * DAY - (i % 10) * DAY - 3 * DAY;
      ledger.addStart({ at, topic: TOPIC_CYCLE[(n + i) % TOPIC_CYCLE.length] });
    }
  }
  return n;
}
