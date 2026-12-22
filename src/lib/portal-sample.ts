/**
 * The client portal preview: one fictional client and one sample matter.
 *
 * The preview shows how a client would follow their own matter: review the
 * engagement, send a document the firm asked for, read the attorney's notes
 * against the draft, check the people named in the plan and ask for a signing
 * time. Everything here is fixed sample content. The preview has no field for
 * typed text and reads no file, so nothing about a real person or a real
 * matter can enter it, and nothing in it is saved outside the visitor's own
 * browser tab or sent anywhere.
 */

export const SAMPLE = {
  client: { first: "Alex", name: "Alex Taylor", initials: "AT" },
  matter: { number: "1042", kind: "Family planning" },
  /** The one-time code shown, already filled in, on the sample invitation. */
  code: "417290",
  /** The published fee the sample engagement quotes; read from the fee register, never typed here. */
  feeId: "estate-plan",
} as const;

export type ViewId = "overview" | "meetings" | "documents" | "review" | "messages" | "fees" | "connections" | "session" | "help";

export const VIEWS: readonly { id: ViewId; label: string; foot?: boolean }[] = [
  { id: "overview", label: "Overview" },
  { id: "meetings", label: "My meetings" },
  { id: "documents", label: "My documents" },
  { id: "review", label: "Plan review" },
  { id: "messages", label: "Messages" },
  { id: "fees", label: "Fees & receipts" },
  { id: "connections", label: "Connections" },
  { id: "session", label: "Secure session", foot: true },
  { id: "help", label: "Get help", foot: true },
];

/** What a client can open before the engagement is accepted. */
const ALWAYS_OPEN: readonly ViewId[] = ["fees", "session", "help"];

export const isView = (v: unknown): v is ViewId => typeof v === "string" && VIEWS.some((x) => x.id === v);

// ---- the engagement ---------------------------------------------------------

export const SCOPE_ROWS = [
  { id: "documents", title: "Will and planning documents", sub: "Review the document list in your letter.", inside: true },
  { id: "signing", title: "Office execution", sub: "Coordinate the signing with our team.", inside: true },
  { id: "outside", title: "Outside this scope", sub: "Deed work, title costs and estate tax planning.", inside: false },
] as const;

export const ENGAGEMENT_STEPS = [
  { n: "01", title: "Review scope", sub: "Read what is included and what is not" },
  { n: "02", title: "Confirm engagement", sub: "Both parties complete the agreement" },
  { n: "03", title: "Pay if due", sub: "Approved payment channel only" },
] as const;

// ---- the attorney's notes on the draft --------------------------------------

export interface DraftNote {
  id: string;
  paragraph: number;
  heading: string;
  /** The passage, in order. One line is the one the note is about. */
  lines: readonly { text: string; marked?: boolean }[];
  title: string;
  body: string;
  /** The question the client can keep for the meeting. */
  question: string;
}

export const DRAFT = { name: "Sample will", version: "03", page: 3, pages: 7 } as const;

export const DRAFT_NOTES: readonly DraftNote[] = [
  {
    id: "representative",
    paragraph: 2,
    heading: "Personal representative",
    lines: [
      { text: "I nominate the person named on the accompanying summary to serve as my personal representative." },
      { text: "If that person cannot serve, I nominate the alternate named in the same summary.", marked: true },
      { text: "Review both choices with counsel before signing." },
    ],
    title: "Who is your backup?",
    body: "This passage identifies a second choice. Let us know if the person you named is still suitable.",
    question: "Is my backup personal representative still the right person?",
  },
  {
    id: "guardian",
    paragraph: 4,
    heading: "Guardian",
    lines: [
      { text: "If a guardian is needed for a minor child of mine, I nominate the person named on the accompanying summary." },
      { text: "This nomination applies only to a child who is under eighteen at that time.", marked: true },
      { text: "Review this choice with counsel before signing." },
    ],
    title: "Does this still fit your family?",
    body: "This passage names who would raise a minor child. Tell us if anything about that person has changed.",
    question: "Is the guardian I named still able and willing?",
  },
  {
    id: "personal-items",
    paragraph: 6,
    heading: "Personal items",
    lines: [
      { text: "I may leave a signed list that gives particular items to particular people." },
      { text: "If I leave no list, those items pass with the rest of my estate.", marked: true },
      { text: "Review this choice with counsel before signing." },
    ],
    title: "Do you want a list?",
    body: "A separate list is optional. Decide before signing day whether you want one.",
    question: "Do I want a separate list for personal items?",
  },
];

// ---- the people named in the plan -------------------------------------------

export type RoleId = "financial" | "health" | "estate";

export interface PlanRole {
  id: RoleId;
  label: string;
  primary: string;
  backup: string;
  source: string;
  title: string;
  body: string;
  question: string;
}

export const ROLES: readonly PlanRole[] = [
  {
    id: "financial",
    label: "Financial",
    primary: "Morgan",
    backup: "Riley",
    source: "Draft financial power, section 2",
    title: "Would Riley still be available?",
    body: "Discuss an alternate with the attorney before changing your instructions.",
    question: "Is Riley still the right backup for financial decisions?",
  },
  {
    id: "health",
    label: "Health care",
    primary: "Morgan",
    backup: "Jordan",
    source: "Draft healthcare surrogate, section 1",
    title: "Does Jordan know your wishes?",
    body: "A backup can only act well if they know what you want. Raise it at the meeting.",
    question: "Does Jordan know my wishes about medical care?",
  },
  {
    id: "estate",
    label: "Estate",
    primary: "Riley",
    backup: "Casey",
    source: "Draft will, page 3",
    title: "Is Casey the right second choice?",
    body: "The backup serves only if the first person cannot. Confirm the order with the attorney.",
    question: "Is Casey the right second choice to carry out my will?",
  },
];

export const isRole = (v: unknown): v is RoleId => typeof v === "string" && ROLES.some((r) => r.id === v);
export const roleOf = (id: RoleId): PlanRole => ROLES.find((r) => r.id === id) as PlanRole;

// ---- signing day ------------------------------------------------------------

export const SIGNING_CHECKS = [
  { id: "final", title: "Review the final version", sub: "Ask about any changes before attending." },
  { id: "identification", title: "Bring acceptable identification", sub: "Confirm details with the office." },
  { id: "witnesses", title: "Witness and notary arrangements", sub: "The office will confirm staffing." },
] as const;

export const SIGNING_PREFERENCES = [
  { id: "morning", label: "A weekday morning" },
  { id: "afternoon", label: "A weekday afternoon" },
  { id: "first", label: "The first time available" },
] as const;

export type PreferenceId = (typeof SIGNING_PREFERENCES)[number]["id"];

// ---- messages ---------------------------------------------------------------

export const OFFICE_MESSAGE = {
  title: "How to find your existing deed",
  body: "The county's official records usually have a copy. Search by the owner's name, or tell us and we will point you to the right office.",
} as const;

/** The only things a visitor can "say" in the preview: prepared replies, never typed text. */
export const REPLIES = [
  { id: "found", text: "Thank you. I found it." },
  { id: "help", text: "I could not find it. Please help." },
  { id: "call", text: "Please call me about this." },
] as const;

// ---- state ------------------------------------------------------------------

export interface PortalState {
  /** The client accepted the sample engagement. */
  accepted: boolean;
  /** Where the replacement copy of the deed stands. */
  deed: "requested" | "received" | "reviewed";
  /** The attorney note that is open. */
  note: number;
  /** The client has been through every note. */
  notesDone: boolean;
  /** Ids of the questions kept for the meeting. */
  kept: string[];
  /** Ids of the notes where a revision was asked for. */
  revisions: string[];
  role: RoleId;
  /** The client has looked at the people in the plan. */
  peopleSeen: boolean;
  /** Signing checklist items the client marked ready. */
  ready: string[];
  preference: PreferenceId | null;
  /** Prepared replies sent, in order. */
  replies: string[];
}

export const START: PortalState = {
  accepted: false,
  deed: "requested",
  note: 0,
  notesDone: false,
  kept: [],
  revisions: [],
  role: "financial",
  peopleSeen: false,
  ready: [],
  preference: null,
  replies: [],
};

export type PortalAction =
  | { type: "accept" }
  | { type: "send-deed" }
  | { type: "deed-reviewed" }
  | { type: "note"; index: number }
  | { type: "next-note" }
  | { type: "keep"; id: string }
  | { type: "revise"; id: string }
  | { type: "role"; id: RoleId }
  | { type: "ready"; id: string }
  | { type: "prefer"; id: PreferenceId }
  | { type: "reply"; id: string }
  | { type: "reset" };

const toggle = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Every question a client can keep, with where it came from. */
export const QUESTIONS: readonly { id: string; text: string; from: string }[] = [
  ...DRAFT_NOTES.map((n) => ({ id: `note-${n.id}`, text: n.question, from: `Attorney note · paragraph ${n.paragraph}` })),
  ...ROLES.map((r) => ({ id: `role-${r.id}`, text: r.question, from: `People in your plan · ${r.label}` })),
];

const QUESTION_IDS = new Set(QUESTIONS.map((q) => q.id));
const NOTE_IDS = new Set(DRAFT_NOTES.map((n) => n.id));
const CHECK_IDS = new Set<string>(SIGNING_CHECKS.map((c) => c.id));
const REPLY_IDS = new Set<string>(REPLIES.map((r) => r.id));
const isPreference = (v: unknown): v is PreferenceId => SIGNING_PREFERENCES.some((p) => p.id === v);

/**
 * Every change the preview can make. Nothing happens out of order: until the
 * engagement is accepted the matter does not move, and the team cannot
 * review a copy that has not been sent.
 */
export function portalReducer(state: PortalState, action: PortalAction): PortalState {
  if (action.type === "reset") return START;
  if (action.type === "accept") return { ...state, accepted: true };
  if (!state.accepted) return state;

  switch (action.type) {
    case "send-deed":
      return state.deed === "requested" ? { ...state, deed: "received" } : state;
    case "deed-reviewed":
      return state.deed === "received" ? { ...state, deed: "reviewed" } : state;
    case "note":
      return action.index >= 0 && action.index < DRAFT_NOTES.length ? { ...state, note: action.index } : state;
    case "next-note": {
      const last = state.note >= DRAFT_NOTES.length - 1;
      return { ...state, note: last ? 0 : state.note + 1, notesDone: state.notesDone || last };
    }
    case "keep":
      return QUESTION_IDS.has(action.id) ? { ...state, kept: toggle(state.kept, action.id) } : state;
    case "revise":
      return NOTE_IDS.has(action.id) ? { ...state, revisions: toggle(state.revisions, action.id) } : state;
    case "role":
      return isRole(action.id) ? { ...state, role: action.id, peopleSeen: true } : state;
    case "ready":
      return CHECK_IDS.has(action.id) ? { ...state, ready: toggle(state.ready, action.id) } : state;
    case "prefer":
      return isPreference(action.id) ? { ...state, preference: action.id } : state;
    case "reply":
      return REPLY_IDS.has(action.id) && !state.replies.includes(action.id) ? { ...state, replies: [...state.replies, action.id] } : state;
    default:
      return state;
  }
}

/** Whether a view can be opened yet. Before acceptance only the engagement, the session and help are open. */
export const canOpen = (state: PortalState, view: ViewId): boolean => state.accepted || ALWAYS_OPEN.includes(view);

/** The view a client lands on. */
export const homeView = (state: PortalState): ViewId => (state.accepted ? "overview" : "fees");

export interface NextStep {
  title: string;
  body: string;
  view: ViewId;
  action: string;
  /** False when the next move belongs to the firm. */
  yours: boolean;
}

/** The one thing the overview puts first. */
export function nextStep(state: PortalState): NextStep {
  if (!state.accepted) {
    return { title: "Review your engagement.", body: "Read the scope and the fee before anything else happens.", view: "fees", action: "Open the review", yours: true };
  }
  if (state.deed === "requested") {
    return {
      title: "Share the current deed.",
      body: "Your attorney needs a copy to discuss the home. A separate quote comes before any transfer work.",
      view: "documents",
      action: "Open request",
      yours: true,
    };
  }
  if (state.deed === "received") {
    return { title: "Your copy is with the team.", body: "They are checking that every page is there. Nothing for you to do yet.", view: "documents", action: "See the history", yours: false };
  }
  if (!state.notesDone) {
    return { title: "Read the attorney's notes.", body: "Three passages in your draft have a note. Keep the questions you want to raise.", view: "review", action: "Read together", yours: true };
  }
  if (!state.peopleSeen) {
    return { title: "Check the people in your plan.", body: "See who is named for each role, and who the backup is.", view: "review", action: "Open the roles", yours: true };
  }
  if (!state.preference) {
    return { title: "Ask for a signing time.", body: "Tell the office what suits you. They confirm before you travel.", view: "meetings", action: "Choose a preference", yours: true };
  }
  return { title: "Wait for the office to confirm.", body: "Your preference is with the team. Please do not come in until a time is confirmed.", view: "meetings", action: "See signing day", yours: false };
}

export interface Stage {
  title: string;
  status: string;
  state: "done" | "now" | "later";
}

/** The matter's stages, for the progress panel. */
export function stages(state: PortalState): Stage[] {
  const records = state.deed === "reviewed";
  return [
    { title: "Engagement accepted", status: state.accepted ? "Complete" : "Waiting for you", state: state.accepted ? "done" : "now" },
    {
      title: "Gather records",
      status: !state.accepted ? "After the engagement" : state.deed === "requested" ? "One item for you" : state.deed === "received" ? "With the team" : "Complete",
      state: !state.accepted ? "later" : records ? "done" : "now",
    },
    {
      title: "Attorney review",
      status: !records ? "Waiting for records" : state.notesDone ? "Notes read" : "Notes ready for you",
      state: !records ? "later" : state.notesDone ? "done" : "now",
    },
    {
      title: "Signing day",
      status: state.preference ? "Preference sent" : "Not yet requested",
      state: state.preference ? "done" : records && state.notesDone ? "now" : "later",
    },
  ];
}

/** How far along the matter is, from 0 to 1. */
export const progressOf = (state: PortalState): number => {
  const all = stages(state);
  return all.filter((s) => s.state === "done").length / all.length;
};

export interface HistoryLine {
  title: string;
  sub: string;
  state: "done" | "now";
}

/** The deed request's history, oldest first. */
export function deedHistory(state: PortalState): HistoryLine[] {
  const lines: HistoryLine[] = [
    { title: "Copy 1 received", sub: "Upload receipt only", state: "done" },
    { title: "Team review", sub: "Page 2 missing", state: "done" },
    { title: "New copy requested", sub: state.deed === "requested" ? "Waiting on you" : "Answered", state: state.deed === "requested" ? "now" : "done" },
  ];
  if (state.deed !== "requested") lines.push({ title: "Copy 2 received", sub: "Upload receipt only", state: "done" });
  if (state.deed === "received") lines.push({ title: "Team review", sub: "In progress", state: "now" });
  if (state.deed === "reviewed") lines.push({ title: "Team review", sub: "All pages present", state: "done" });
  return lines;
}

export interface ActivityLine {
  id: string;
  title: string;
  sub: string;
  view: ViewId;
}

/** What happened lately, newest first. */
export function activity(state: PortalState): ActivityLine[] {
  const lines: ActivityLine[] = [];
  if (state.preference) lines.push({ id: "signing", title: "Signing time", sub: "Preference sent to the office", view: "meetings" });
  if (state.deed === "reviewed") lines.push({ id: "deed-ok", title: "Deed, copy 2", sub: "All pages present", view: "documents" });
  if (state.deed === "received") lines.push({ id: "deed-in", title: "Deed, copy 2", sub: "Received. Review in progress", view: "documents" });
  if (state.accepted) lines.push({ id: "letter", title: "Engagement letter", sub: "Signed copy available", view: "fees" });
  lines.push({ id: "message", title: "Message from the office", sub: OFFICE_MESSAGE.title, view: "messages" });
  return lines;
}

/** The questions kept for the meeting, in the order the portal offers them. */
export const keptQuestions = (state: PortalState) => QUESTIONS.filter((q) => state.kept.includes(q.id));

/**
 * Read back what the browser tab kept. Anything that is not one of the
 * preview's own ids is dropped, so the kept state can only hold sample values.
 */
export function parsePortal(value: unknown): PortalState {
  if (!value || typeof value !== "object") return START;
  const v = value as Record<string, unknown>;
  const list = (x: unknown, allowed: Set<string>): string[] =>
    Array.isArray(x) ? Array.from(new Set(x.filter((i): i is string => typeof i === "string" && allowed.has(i)))) : [];
  const accepted = v.accepted === true;
  if (!accepted) return START;
  const deed = v.deed === "received" || v.deed === "reviewed" ? v.deed : "requested";
  const note = typeof v.note === "number" && Number.isInteger(v.note) && v.note >= 0 && v.note < DRAFT_NOTES.length ? v.note : 0;
  return {
    accepted,
    deed,
    note,
    notesDone: v.notesDone === true,
    kept: list(v.kept, QUESTION_IDS),
    revisions: list(v.revisions, NOTE_IDS),
    role: isRole(v.role) ? v.role : "financial",
    peopleSeen: v.peopleSeen === true,
    ready: list(v.ready, CHECK_IDS),
    preference: isPreference(v.preference) ? v.preference : null,
    replies: list(v.replies, REPLY_IDS),
  };
}
