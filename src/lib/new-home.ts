import { GOALS, agendaId } from "./life-planner";
import { HOME_LAYERS, PLANNER_TOPICS } from "./planner";

/**
 * Content for the "new home" page: "You got the keys. Now check the deed."
 *
 * A visitor who has just closed says two things, by tapping: what plan they
 * already have, and whether they have seen the recorded deed. The page hands
 * back three of the site's prepared questions that fit, ready to add to the
 * agenda for a first call.
 *
 * It writes no question of its own. Every question comes from the meeting
 * planner, the home in four layers or "What's changing?", under the id it
 * already has there, so a question added here is the same one on those pages.
 * Like them it reaches no conclusion and asks for no name, address or document.
 */

export type PlanAnswer = "will" | "trust" | "none";
export type DeedAnswer = "seen" | "not-yet" | "unsure";

export const PLAN_ANSWERS: readonly { id: PlanAnswer; label: string }[] = [
  { id: "will", label: "A will" },
  { id: "trust", label: "A trust" },
  { id: "none", label: "Neither yet" },
];

export const DEED_ANSWERS: readonly { id: DeedAnswer; label: string }[] = [
  { id: "seen", label: "Yes, I have it" },
  { id: "not-yet", label: "Not yet" },
  { id: "unsure", label: "Not sure" },
];

export const isPlanAnswer = (v: unknown): v is PlanAnswer => PLAN_ANSWERS.some((a) => a.id === v);
export const isDeedAnswer = (v: unknown): v is DeedAnswer => DEED_ANSWERS.some((a) => a.id === v);

export interface CallQuestion {
  /** The id the question has on the agenda, shared with the tool it comes from. */
  id: string;
  q: string;
  /** Where the question comes from, as the agenda labels it. */
  from: string;
  /** One line about what the attorney would look at. */
  note: string;
}

const layer = (id: string): CallQuestion => {
  const l = HOME_LAYERS.find((x) => x.id === id);
  if (!l) throw new Error(`Unknown layer: ${id}`);
  return { id: l.id, q: l.question, from: `Property guide · ${l.name}`, note: l.looksAt };
};

const homeTopic = PLANNER_TOPICS.find((t) => t.id === "home");
const planner = (side: "will" | "trust"): CallQuestion => {
  if (!homeTopic) throw new Error("The meeting planner has no home topic");
  return { id: homeTopic[side].id, q: homeTopic[side].ask, from: `Meeting planner · ${homeTopic.tab}`, note: homeTopic.body };
};

const changing = (goalId: "home" | "family", topicId: string): CallQuestion => {
  const goal = GOALS.find((g) => g.id === goalId);
  const topic = goal?.topics.find((t) => t.id === topicId);
  if (!goal || !topic) throw new Error(`Unknown topic: ${goalId}/${topicId}`);
  return { id: agendaId(goal.id, topic.id), q: topic.question, from: `What's changing · ${goal.label}`, note: topic.body };
};

/**
 * The three questions that fit two answers: one about the plan, one about the
 * deed, one about the people or the ownership. Never more than three, so the
 * list fits a 20-minute call with room to spare.
 */
export function questionsFor(plan: PlanAnswer, deed: DeedAnswer): CallQuestion[] {
  const about =
    plan === "will" ? [planner("will"), changing("home", "people")] : plan === "trust" ? [layer("layer-trust"), planner("trust")] : [changing("family", "documents"), changing("home", "people")];
  const record = deed === "seen" ? layer("layer-deed") : layer("layer-recording");
  return [about[0], record, about[1]];
}

/** The sentence above the three questions. */
export function headingFor(plan: PlanAnswer): string {
  return plan === "will" ? "Three questions for a home and a will." : plan === "trust" ? "Three questions for a home and a trust." : "Three questions for a first plan.";
}

/** Fees from the published register that most often come up after a purchase. Ids only: figures are never typed here. */
export const NEW_HOME_FEES: readonly string[] = ["deed-into-trust", "lady-bird-deed", "estate-plan", "trust-package"];

/** What to have nearby for the call. Things a buyer already holds; nothing is sent ahead. */
export const NEW_HOME_READY: readonly { title: string; sub: string }[] = [
  { title: "The deed from your closing", sub: "The recorded copy if you have it, or the copy you signed." },
  { title: "Your closing statement", sub: "It shows the names of the buyers and the date." },
  { title: "Any will or trust you already have", sub: "Have it nearby. Please keep records until the firm asks for them." },
];
