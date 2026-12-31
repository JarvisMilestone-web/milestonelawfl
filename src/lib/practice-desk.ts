import { fee, figure, price, priceNote } from "./fees";
import { PAGE_LANGUAGES, isReviewed } from "./language-pages";
import { OFFERED_LANGUAGES, REVIEWED_EMAIL_LANGUAGES, REVIEWED_PAGE_LANGUAGES } from "./scheduler/config";
import type { DeskInsights } from "./scheduler/desk-types";

/**
 * The practice desk's three working screens beside "today at the firm":
 *
 *   Intake     "Review before engagement": a possible name match holds the
 *              engagement invitation until a lawyer has looked.
 *   Approvals  "Resolve before publishing": what on this website is waiting
 *              for someone at the firm to sign it off.
 *   Insights   "What happened after the click?": a month's inquiries followed
 *              from a started booking to an engagement.
 *
 * Intake runs on one invented file and says so on the screen: the firm's
 * conflict system is not part of this website. Approvals is real: it reads
 * the same switches the website itself reads, so a translation the firm
 * approves leaves the list by itself. Insights is real for a signed-in member
 * of staff, counted from the firm's own bookings and the outcomes staff mark
 * on the desk; anyone else, and a desk that is not switched on, sees three
 * invented months, labelled as a sample.
 */

// ---- the desk's own menu ------------------------------------------------------

export type DeskScreen = "today" | "intake" | "approvals" | "insights" | "model";

export const DESK_MENU: readonly { id: DeskScreen; label: string; href: string }[] = [
  { id: "today", label: "Overview", href: "/desk/" },
  { id: "intake", label: "Intake queue", href: "/desk/intake/" },
  { id: "approvals", label: "Approvals", href: "/desk/approvals/" },
  { id: "insights", label: "Insights", href: "/desk/insights/" },
  { id: "model", label: "Marketing model", href: "/desk/model/" },
];

// ---- intake: review before engagement -----------------------------------------

/** One invented intake file. No name is in it, on purpose: the screen shows what scheduling staff may see. */
export const INTAKE_SAMPLE = { ref: "MM-1042", topic: "Wills and trusts", call: "A free 20-minute call, booked" } as const;

export type IntakeStage = "flagged" | "requested" | "cleared" | "declined";
export type IntakeLogId = "flagged" | "requested" | "cleared" | "declined";

export interface IntakeState {
  stage: IntakeStage;
  log: IntakeLogId[];
}

export const INTAKE_START: IntakeState = { stage: "flagged", log: ["flagged"] };

export type IntakeAction = { type: "request" } | { type: "clear" } | { type: "decline" } | { type: "restart" };

export const INTAKE_LOG: Record<IntakeLogId, string> = {
  flagged: "Possible name match found at intake. The engagement invitation is held.",
  requested: "Scheduling staff asked the duty attorney to review. No details were written to the calendar.",
  cleared: "The duty attorney cleared the review. The engagement invitation may be sent.",
  declined: "The duty attorney decided the firm cannot proceed. The approved closing message is used.",
};

/** Whether an action can be taken. Only a lawyer's answer moves a file past the review, and only after it was asked for. */
export function intakeCan(state: IntakeState, type: IntakeAction["type"]): boolean {
  if (type === "restart") return true;
  if (type === "request") return state.stage === "flagged";
  return state.stage === "requested";
}

export function intakeReducer(state: IntakeState, action: IntakeAction): IntakeState {
  if (action.type === "restart") return INTAKE_START;
  if (!intakeCan(state, action.type)) return state;
  const stage: IntakeStage = action.type === "request" ? "requested" : action.type === "clear" ? "cleared" : "declined";
  return { stage, log: [...state.log, stage] };
}

/** True only once a lawyer has cleared the review. Nothing else releases the invitation. */
export const invitationOpen = (state: IntakeState): boolean => state.stage === "cleared";

export interface IntakeRow {
  id: "invitation" | "owner" | "automation";
  title: string;
  sub: string;
  detail: string;
}

/** The three lines of the restricted workflow, as they stand. */
export function intakeRows(state: IntakeState): IntakeRow[] {
  const open = state.stage === "flagged" || state.stage === "requested";
  return [
    {
      id: "invitation",
      title: "Engagement invitation",
      sub: open ? "Blocked pending lawyer review" : state.stage === "cleared" ? "Released by the duty attorney" : "Not sent. The firm is not proceeding",
      detail: "An invitation to engage the firm goes out only after a lawyer has cleared the review. A booked call, a payment or the passing of time does not release it.",
    },
    {
      id: "owner",
      title: "Review owner",
      sub: state.stage === "flagged" ? "Duty attorney" : state.stage === "requested" ? "Duty attorney. Review requested" : "Duty attorney. Review closed",
      detail: "One lawyer owns the review from start to finish. Scheduling staff ask for it and are told the outcome, never the reason.",
    },
    {
      id: "automation",
      title: "Reminders and routing",
      sub: open ? "Paused while the review is open" : state.stage === "cleared" ? "Running again" : "Stopped for this file",
      detail: "Automatic reminders and routing stop while a review is open, so no message goes out that a lawyer has not allowed.",
    },
  ];
}

export interface StaffCard {
  eyebrow: string;
  title: string;
  body: string;
  tone: "pending" | "cleared" | "declined";
}

/** What scheduling staff see. It never says who or what matched. */
export function staffCard(state: IntakeState): StaffCard {
  if (state.stage === "cleared") {
    return { eyebrow: "Visible to scheduling staff", title: "Review cleared", body: "The engagement invitation may be sent. The reason for the review stays in the conflict system.", tone: "cleared" };
  }
  if (state.stage === "declined") {
    return { eyebrow: "Visible to scheduling staff", title: "Not proceeding", body: "Use the approved closing message. Give no reason. Send any question to the duty attorney.", tone: "declined" };
  }
  return {
    eyebrow: "Visible to scheduling staff",
    title: "Review pending",
    body: "Do not describe a match to a caller. Use the approved holding message. Handle any appointment changes separately.",
    tone: "pending",
  };
}

/** The message staff may use while a file is held, and the one for a file the firm cannot take. Sample wording. */
export function approvedMessage(state: IntakeState): { title: string; body: string } {
  return state.stage === "declined"
    ? {
        title: "Approved closing message",
        body: "Thank you for contacting the firm. We are not able to assist with this matter. If a deadline applies to you, please speak to another attorney promptly.",
      }
    : {
        title: "Approved holding message",
        body: "Thank you for your patience. We are completing a routine review before we confirm the next step, and we will contact you as soon as it is done. If a deadline applies to you, please call the office.",
      };
}

/** What the calendar entry for this file may hold. Names of other people and facts of a matter are never among them. */
export const CALENDAR_ENTRY: readonly { label: string; value: string; shown: boolean }[] = [
  { label: "Reference", value: INTAKE_SAMPLE.ref, shown: true },
  { label: "Broad topic", value: INTAKE_SAMPLE.topic, shown: true },
  { label: "Length", value: "20 minutes", shown: true },
  { label: "Other parties", value: "Kept in the conflict system", shown: false },
  { label: "Case details", value: "Kept in the conflict system", shown: false },
];

/** The file's history, newest first. */
export function intakeHistory(state: IntakeState): { n: string; text: string }[] {
  return state.log.map((id, i) => ({ n: String(i + 1).padStart(2, "0"), text: INTAKE_LOG[id] })).reverse();
}

// ---- approvals: resolve before publishing --------------------------------------

export type DecisionOwner = "Attorney";

export interface Decision {
  id: string;
  title: string;
  /** What stands open, or how it was settled. */
  detail: string;
  owner: DecisionOwner;
  open: boolean;
  /** What the website does today, and what it would do once signed off. */
  now: string;
  then: string;
  /** A page of this site where the item can be read, if there is one. */
  href?: string;
}

const LANGUAGE_NAME: Record<string, string> = { ru: "Russian", uk: "Ukrainian" };

/**
 * Everything written for the website that waits for a signature at the firm,
 * read from the switches the website itself uses. Pass other values to see
 * the list as it would stand with a language approved.
 */
export function decisions(reviewedPages: readonly string[] = REVIEWED_PAGE_LANGUAGES, reviewedEmails: readonly string[] = REVIEWED_EMAIL_LANGUAGES): Decision[] {
  const pages: Decision[] = PAGE_LANGUAGES.map((lang) => {
    const done = isReviewed(lang, reviewedPages);
    return {
      id: `page-${lang}`,
      title: `${LANGUAGE_NAME[lang]} summary page`,
      detail: done ? "Signed off. The page is public." : "A draft. An attorney who reads the language signs it off before it goes public.",
      owner: "Attorney",
      open: !done,
      now: "Kept out of the menus and the sitemap, closed to search engines, and marked as a draft.",
      then: "In the language menu and the sitemap, open to search engines, with the draft notice removed.",
      href: `/${lang}/`,
    };
  });
  const emailLanguages = OFFERED_LANGUAGES.filter((l) => l !== "en");
  const emailsDone = emailLanguages.every((l) => reviewedEmails.includes(l));
  const waiting = emailLanguages.filter((l) => !reviewedEmails.includes(l)).map((l) => LANGUAGE_NAME[l] ?? l);
  return [
    ...pages,
    {
      id: "emails",
      title: "Booking emails in Russian and Ukrainian",
      detail: emailsDone ? "Signed off. Each visitor receives the language they asked for." : `Drafts. Waiting for a fluent reader at the firm: ${waiting.join(" and ")}.`,
      owner: "Attorney",
      open: !emailsDone,
      now: "A visitor who asks for Russian or Ukrainian receives the English email.",
      then: "A visitor receives the email in the language they asked for.",
    },
  ];
}

export interface Settled {
  id: string;
  title: string;
  /** The figures, formatted by the fee register. Never typed here. */
  figures: string;
  detail: string;
  now: string;
  then: string;
}

/**
 * Two fees that once had more than one published figure and now have one
 * entry each in the register, with its package rate and its rate on its own.
 */
export function settledFees(): Settled[] {
  return (["deed", "lady-bird-deed"] as const).map((id) => {
    const item = fee(id);
    const alone = priceNote(id) ?? "";
    return {
      id: `fee-${id}`,
      title: item.name,
      figures: `${figure(id)} / ${alone.replace(/ \+ recording| on its own/g, "")}`,
      detail: "Settled in the fee register: one figure beside a package, one on its own.",
      now: `${price(id)} beside a package.`,
      then: `${alone.charAt(0).toUpperCase()}${alone.slice(1)}.`,
    };
  });
}

/** "3 open decisions", and whether anything is on hold. */
export function releaseSummary(list: readonly Decision[] = decisions()): { open: number; label: string; held: boolean; title: string; body: string } {
  const open = list.filter((d) => d.open).length;
  return {
    open,
    label: `${open} open ${open === 1 ? "decision" : "decisions"}`,
    held: open > 0,
    title: open > 0 ? "Release on hold" : "Nothing on hold",
    body: open > 0 ? "The English version stays public until each item is signed off. Nothing here publishes by itself." : "Every item on this list has been signed off.",
  };
}

// ---- insights: what happened after the click? ---------------------------------

export type TopicId = "wills-trusts" | "real-estate" | "deed-review" | "help-me-choose";
export type SegmentId = "all" | TopicId;

/** Per step: started booking, confirmed, attended, engaged. */
export type StepCounts = readonly [number, number, number, number];

export interface Cohort {
  id: string;
  label: string;
  /** One row of counts for each booking topic. */
  counts: Record<TopicId, StepCounts>;
  /**
   * Per topic: confirmed calls with no outcome yet, because they are still
   * ahead or nobody has marked them. They are left out of the kept rate, which
   * would otherwise count a call that has not happened as one that was missed.
   */
  pending?: Record<TopicId, number>;
  /** Calls from this month whose time has passed and that nobody has marked. */
  unmarked?: number;
}

/** The topics a visitor can choose when booking, under the names the desk already uses for them. */
export const TOPICS: readonly { id: TopicId; label: string }[] = [
  { id: "wills-trusts", label: "Wills and trusts" },
  { id: "real-estate", label: "Real estate" },
  { id: "deed-review", label: "Deed review" },
  { id: "help-me-choose", label: "Not sure yet" },
];

export const SEGMENTS: readonly { id: SegmentId; label: string }[] = [{ id: "all", label: "All inquiries" }, ...TOPICS];

/**
 * Three invented months, newest first. The newest adds up to the planned
 * screen's figures: 120 started, 72 confirmed, 54 attended, 18 engaged.
 */
export const COHORTS: readonly Cohort[] = [
  { id: "m3", label: "Sample month 3", counts: { "wills-trusts": [58, 38, 30, 11], "real-estate": [36, 22, 16, 5], "deed-review": [16, 8, 5, 1], "help-me-choose": [10, 4, 3, 1] } },
  { id: "m2", label: "Sample month 2", counts: { "wills-trusts": [48, 31, 22, 8], "real-estate": [34, 20, 13, 3], "deed-review": [12, 6, 4, 1], "help-me-choose": [10, 3, 2, 1] } },
  { id: "m1", label: "Sample month 1", counts: { "wills-trusts": [40, 22, 14, 4], "real-estate": [26, 14, 9, 2], "deed-review": [9, 4, 2, 1], "help-me-choose": [6, 3, 2, 1] } },
];

export const FUNNEL_STEPS = ["Started booking", "Confirmed", "Attended", "Engaged"] as const;

/** A topic's figure smaller than this is not shown, so one person cannot be picked out of a report. */
export const SMALL_SEGMENT = 10;

export const isSegment = (v: unknown): v is SegmentId => SEGMENTS.some((s) => s.id === v);
export const cohortOf = (id: string, cohorts: readonly Cohort[] = COHORTS): Cohort => cohorts.find((c) => c.id === id) ?? cohorts[0];

/** "2027-01" as "January 2027". */
export function monthLabel(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(Date.UTC(year, m - 1, 1));
}

/**
 * The firm's own months, as the desk's database returns them, in the shape the
 * screen draws. Newest first, as they arrive.
 */
export function cohortsFrom(insights: DeskInsights): Cohort[] {
  return insights.months.map((m) => ({
    id: m.month,
    label: monthLabel(m.month),
    counts: Object.fromEntries(TOPICS.map((t) => [t.id, [...m.counts[t.id]] as unknown as StepCounts])) as Record<TopicId, StepCounts>,
    pending: Object.fromEntries(TOPICS.map((t) => [t.id, m.pending[t.id]])) as Record<TopicId, number>,
    unmarked: m.unmarked,
  }));
}

/**
 * Which topics' figures are held back at each step.
 *
 * First, any topic under the limit. Then, if that leaves exactly one topic
 * held at a step, the smallest of the others is held with it: the month's
 * total is shown, so a single missing figure could be found by subtraction.
 * Two missing figures cannot.
 */
export function heldTopics(counts: Record<TopicId, StepCounts>): ReadonlySet<TopicId>[] {
  return FUNNEL_STEPS.map((_, step) => {
    const held = new Set<TopicId>(TOPICS.filter((t) => counts[t.id][step] < SMALL_SEGMENT).map((t) => t.id));
    if (held.size === 1) {
      const rest = TOPICS.filter((t) => !held.has(t.id)).sort((a, b) => counts[a.id][step] - counts[b.id][step]);
      if (rest.length > 0) held.add(rest[0].id);
    }
    return held;
  });
}

export interface FunnelStep {
  label: string;
  /** Null when the figure is held back. */
  count: number | null;
  /** Share of those who started, from 0 to 1. Null with the count, or when the starting figure is held. */
  share: number | null;
  /** Share of the step before, from 0 to 1. Null for the first step and wherever either figure is held. */
  kept: number | null;
}

export interface Funnel {
  steps: FunnelStep[];
  /**
   * Attended out of the confirmed calls whose outcome is known, as a whole
   * percentage. Null when a figure it needs is held back, or no call has an
   * outcome yet.
   */
  keptRate: number | null;
  /** Confirmed calls with no outcome yet. Null when the confirmed figure is held back. */
  pending: number | null;
  /** True when at least one figure was held back. */
  suppressed: boolean;
  sentence: string;
}

/** The funnel for one month and one segment. A small figure is held back, never rounded or guessed. */
export function funnelOf(cohort: Cohort, segment: SegmentId): Funnel {
  const raw: number[] = segment === "all" ? FUNNEL_STEPS.map((_, i) => TOPICS.reduce((sum, t) => sum + cohort.counts[t.id][i], 0)) : [...cohort.counts[segment]];
  // The whole firm's month is not a small group; one topic's figures can be.
  const held = heldTopics(cohort.counts);
  const hidden = (step: number) => segment !== "all" && held[step].has(segment);
  const steps: FunnelStep[] = raw.map((n, i) => {
    const hide = hidden(i);
    return {
      label: FUNNEL_STEPS[i],
      count: hide ? null : n,
      share: hide || hidden(0) ? null : raw[0] > 0 ? n / raw[0] : 0,
      kept: hide || i === 0 || hidden(i - 1) || raw[i - 1] === 0 ? null : n / raw[i - 1],
    };
  });
  const suppressed = steps.some((s) => s.count === null);
  const [, confirmed, attended] = steps;
  const waiting = segment === "all" ? TOPICS.reduce((sum, t) => sum + (cohort.pending?.[t.id] ?? 0), 0) : (cohort.pending?.[segment] ?? 0);
  const known = confirmed.count !== null && attended.count !== null;
  // A call still ahead, or not marked, is neither kept nor missed: it is left out of the rate.
  const decided = known ? (confirmed.count as number) - waiting : 0;
  const keptRate = known && decided > 0 ? Math.round(((attended.count as number) / decided) * 100) : null;
  const sentence = !known
    ? "Too few calls in this group to report a rate. Look at all inquiries, or a longer period."
    : decided <= 0
      ? "No call from this month has an outcome yet. The rate appears once calls are marked on the desk."
      : waiting > 0
        ? `${attended.count} attended out of ${decided} with a known outcome. ${waiting} more ${waiting === 1 ? "is" : "are"} still ahead or not marked.`
        : `${attended.count} attended out of ${confirmed.count} confirmed. Review cancellations and missed calls before increasing spend.`;
  return { steps, keptRate, pending: confirmed.count === null ? null : waiting, suppressed, sentence };
}

/** The funnel for one month by its id: one of the sample months unless other months are given. */
export const funnel = (cohortId: string, segment: SegmentId, cohorts: readonly Cohort[] = COHORTS): Funnel => funnelOf(cohortOf(cohortId, cohorts), segment);

/** Where a month loses the most people, as the step and how many did not continue. Null when figures are held back. */
export function biggestDrop(f: Funnel): { from: string; to: string; lost: number } | null {
  let worst: { from: string; to: string; lost: number } | null = null;
  for (let i = 1; i < f.steps.length; i += 1) {
    const a = f.steps[i - 1].count;
    const b = f.steps[i].count;
    if (a === null || b === null) return null;
    if (!worst || a - b > worst.lost) worst = { from: f.steps[i - 1].label, to: f.steps[i].label, lost: a - b };
  }
  return worst;
}
