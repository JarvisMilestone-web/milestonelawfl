import type { MatterId } from "./checklist";

/**
 * Content for "What's changing?", the planner that starts from a life event.
 *
 * A visitor picks what is changing. Around that sit three subjects, each with
 * one question to bring to the first call. Below are three things to have
 * with them, the published fees that most often come up, and their agenda.
 *
 * Like the other tools it only helps a visitor arrive prepared. Every line is
 * a question to ask or a thing to have nearby; none says what a person should
 * do, and none asks for a name, a document or a figure.
 */

export type GoalId = "home" | "trust" | "family";

export interface PlanTopic {
  id: string;
  /** The short label on the diagram. */
  label: string;
  question: string;
  body: string;
}

export interface Goal {
  id: GoalId;
  /** The tab. */
  label: string;
  /** The name in the middle of the diagram. */
  plan: string;
  topics: readonly [PlanTopic, PlanTopic, PlanTopic];
  bring: readonly [string, string, string];
  /** Ids in the fee register, most relevant first. */
  fees: readonly string[];
  /** The preparation list that fits, and the booking topic. */
  matter: MatterId;
  topic: "wills-trusts" | "deed-review" | "real-estate";
}

export const GOALS: readonly Goal[] = [
  {
    id: "home",
    label: "Buying a home",
    plan: "New home",
    topics: [
      {
        id: "deed",
        label: "Deed",
        question: "Who should appear on the proposed deed?",
        body: "Bring the proposed buyer names to your attorney before signing. Ask how any existing plan affects the discussion.",
      },
      {
        id: "people",
        label: "People",
        question: "Who would handle this home if I could not?",
        body: "A power of attorney and a will each name a person. Ask whether the people you named still fit once you own the home.",
      },
      {
        id: "trust",
        label: "Trust",
        question: "If I have a trust, would the home need to go into it?",
        body: "A trust only governs what is moved into it. Ask what would have to be signed and recorded, and when.",
      },
    ],
    bring: ["Purchase contract", "Most recent estate plan, if any", "List of dates to discuss"],
    fees: ["deed", "deed-into-trust", "estate-plan"],
    matter: "closing",
    topic: "real-estate",
  },
  {
    id: "trust",
    label: "Reviewing a trust",
    plan: "Existing trust",
    topics: [
      {
        id: "funding",
        label: "Funding",
        question: "Is everything that should be in my trust actually in it?",
        body: "Ask the attorney to go through the deed and the account list with you, one item at a time.",
      },
      {
        id: "people",
        label: "People",
        question: "Are my successor trustee and the backup still right?",
        body: "The people named years ago may have moved, aged or changed. Ask how a change is made.",
      },
      {
        id: "changes",
        label: "Changes",
        question: "What has changed since I signed?",
        body: "A move, a marriage, a birth or a death can each matter. Bring the dates and ask what they touch.",
      },
    ],
    bring: ["The signed trust and any amendments", "The deed to each property", "A list of accounts and how each is titled"],
    fees: ["deed-into-trust", "trust-package", "hourly"],
    matter: "trust",
    topic: "wills-trusts",
  },
  {
    id: "family",
    label: "Planning for family",
    plan: "Family plan",
    topics: [
      {
        id: "children",
        label: "Children",
        question: "Who would raise my children, and who is the backup?",
        body: "A will is where a parent can name a guardian. Ask how the choice is recorded and how it is changed.",
      },
      {
        id: "decisions",
        label: "Decisions",
        question: "Who would make money and medical decisions for me?",
        body: "An estate plan usually names one person for each. Ask what each document lets that person do.",
      },
      {
        id: "documents",
        label: "Documents",
        question: "Would a will, a trust or both fit my family?",
        body: "The attorney answers this after hearing what you own and who depends on you. Bring the question as it is.",
      },
    ],
    bring: ["The full legal names of the people involved", "A rough list of what you own", "Any will or trust you already have"],
    fees: ["will-package", "estate-plan", "trust-package"],
    matter: "will",
    topic: "wills-trusts",
  },
];

export const isGoal = (v: unknown): v is GoalId => typeof v === "string" && GOALS.some((g) => g.id === v);
export const goalOf = (id: GoalId): Goal => GOALS.find((g) => g.id === id) as Goal;

/** The id a question has on the visitor's agenda. */
export const agendaId = (goal: GoalId, topicId: string): string => `changing-${goal}-${topicId}`;

/**
 * Where each subject sits around the plan: the first above, the others below
 * to the left and right. Angles are in degrees, clockwise from the top.
 */
export const ORBIT_ANGLES: readonly [number, number, number] = [0, 240, 120];

/**
 * A point on the orbit, as percentages of the diagram's box. The radius leaves
 * room for the longest label on a narrow phone, selected and slightly enlarged.
 */
export function orbitPoint(angleDeg: number, radiusPct = 36): { left: number; top: number } {
  const a = (angleDeg * Math.PI) / 180;
  return { left: 50 + Math.sin(a) * radiusPct, top: 50 - Math.cos(a) * radiusPct };
}
