import { RECORD_SAMPLE } from "./record-demo";
import { SITE } from "./site";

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

export type ViewId =
  | "overview"
  | "meetings"
  | "documents"
  | "review"
  | "messages"
  | "fees"
  | "connections"
  | "session"
  | "help"
  // Screens opened from another screen rather than from the menu.
  | "permission"
  | "timelines"
  | "record"
  | "successor"
  | "funding"
  | "checkin";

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

/**
 * Screens opened from another screen. Each belongs to the menu entry it is
 * reached from, which stays lit while the screen is open.
 */
export const SUBVIEWS: readonly { id: ViewId; label: string; parent: ViewId }[] = [
  { id: "permission", label: "Connect by choice", parent: "connections" },
  { id: "timelines", label: "One home, two timelines", parent: "connections" },
  { id: "record", label: "A record needs review", parent: "connections" },
  { id: "successor", label: "Prepare a successor", parent: "connections" },
  { id: "funding", label: "What still needs attention?", parent: "review" },
  { id: "checkin", label: "A year in review", parent: "overview" },
];

/** The menu entry a screen belongs to: itself, or the one it was opened from. */
export const parentOf = (view: ViewId): ViewId => SUBVIEWS.find((s) => s.id === view)?.parent ?? view;

/** What a client can open before the engagement is accepted. */
const ALWAYS_OPEN: readonly ViewId[] = ["fees", "session", "help"];

export const isView = (v: unknown): v is ViewId => typeof v === "string" && (VIEWS.some((x) => x.id === v) || SUBVIEWS.some((x) => x.id === v));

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

// ---- the title company: one request, by choice ---------------------------------

export type TitleChoice = "unasked" | "separate" | "allowed" | "revoked";
export type RecordStage = "pending" | "differs" | "verified";

/** The last four characters of the sample parcel reference, as the deed and the first record show it. */
export const PARCEL = { expected: RECORD_SAMPLE.deed.parcel.slice(-4), incoming: RECORD_SAMPLE.receipt.wrongParcel.slice(-4) } as const;

/** What one request would carry, and what it never does. */
export const SHARING_ROWS = [
  {
    id: "shared",
    title: "Shared if approved",
    sub: "Reference number and request for status",
    detail: "A matter reference and one question: has the deed been recorded? No names beyond yours, no documents and no fee details.",
  },
  {
    id: "private",
    title: "Kept private",
    sub: "Your estate plan, notes and other records",
    detail: "Your will, the attorney's notes, your messages and everything else in this portal stay with the law firm.",
  },
] as const;

export const PERMISSION_TERMS = [
  { title: "Recipient", sub: SITE.titleCompany },
  { title: "Purpose", sub: "Verify a filing status" },
  { title: "Duration", sub: "One request, up to 7 days" },
  { title: "Control", sub: "Revoke future access at any time" },
] as const;

/** The line under the permission controls: what has actually left the law firm. */
export function permissionNotice(state: PortalState): { text: string; tone: "quiet" | "sent" } {
  switch (state.title) {
    case "allowed":
      return { text: "One request sent in this sample: a reference number and a question. Nothing else.", tone: "sent" };
    case "revoked":
      return { text: "Access revoked. Nothing more is asked for or received.", tone: "quiet" };
    case "separate":
      return { text: "Kept separate. No information sent.", tone: "quiet" };
    default:
      return { text: "No information sent.", tone: "quiet" };
  }
}

/** The legal work on the home, as the law firm's own record has it. */
export function legalTimeline(state: PortalState): Stage[] {
  return [
    { title: "Review ownership", status: "Attorney review complete", state: "done" },
    { title: "Confirm scope", status: "Separate written engagement accepted", state: "done" },
    {
      title: "Review signed deed",
      status: state.record === "verified" ? "Recording confirmed by an attorney" : state.record === "differs" ? "A record arrived and is under review" : "Await recording evidence",
      state: state.record === "verified" ? "done" : "now",
    },
  ];
}

/**
 * The title company's side, or null while nothing of it may be shown: the
 * client has not allowed a request and no record is in the file.
 */
export function settlementTimeline(state: PortalState): Stage[] | null {
  if (state.title !== "allowed" && state.record === "pending") return null;
  return [
    { title: "Closing complete", status: "Reported by Title", state: "done" },
    { title: "Submitted for recording", status: state.record === "pending" ? "Reference pending" : "Reference received", state: state.record === "pending" ? "now" : "done" },
    {
      title: "Recorded copy",
      status: state.record === "verified" ? "Verified by the law firm" : state.record === "differs" ? "Held: the references differ" : "No verified record yet",
      state: state.record === "verified" ? "done" : state.record === "differs" ? "now" : "later",
    },
  ];
}

/** The notice under the two timelines. A signature never moves it; evidence an attorney has checked does. */
export function trackerNotice(state: PortalState): { lead: string; text: string; tone: "amber" | "teal" } {
  if (state.record === "verified") return { lead: "Recorded.", text: "An attorney compared the recorded copy with your signed deed.", tone: "teal" };
  if (state.record === "differs") return { lead: "Held for review.", text: "A record arrived, and its property reference differs from your deed.", tone: "amber" };
  return { lead: "Pending evidence.", text: "A signed document alone cannot switch this tracker to recorded.", tone: "amber" };
}

/** The evidence, side by side, for "A record needs review". */
export function evidenceRows(state: PortalState): { id: string; title: string; sub: string; detail: string }[] {
  const settled = state.record === "verified";
  return [
    { id: "expected", title: "Expected reference", sub: `Sample parcel ending in ${PARCEL.expected}`, detail: "The reference on the deed you signed. The law firm took it from the deed itself." },
    {
      id: "incoming",
      title: settled ? "Corrected record" : "Incoming record",
      sub: `Sample parcel ending in ${settled ? PARCEL.expected : PARCEL.incoming}`,
      detail: settled ? "A corrected record replaced the first. Its reference matches your deed." : "The reference on the record that arrived. Two digits are in a different order.",
    },
    {
      id: "status",
      title: "Last accepted status",
      sub: settled ? "Recorded, confirmed by an attorney" : "Submitted for recording",
      detail: settled ? "The status changed only after an attorney compared the two." : "The status stays here until an attorney accepts a record. A record that differs is not accepted.",
    },
  ];
}

/** The recording's status history, oldest first. */
export function recordHistory(state: PortalState): HistoryLine[] {
  const lines: HistoryLine[] = [
    { title: "Deed signed", sub: "Signed, witnessed and notarized", state: "done" },
    { title: "Submitted for recording", sub: "Reported by the title company", state: state.record === "pending" ? "now" : "done" },
  ];
  if (state.record !== "pending") lines.push({ title: "A record arrived", sub: `Parcel ending in ${PARCEL.incoming}. Not accepted`, state: state.record === "differs" ? "now" : "done" });
  if (state.record === "verified") {
    lines.push({ title: "The office checked the source", sub: `Corrected record, parcel ending in ${PARCEL.expected}`, state: "done" });
    lines.push({ title: "Recording confirmed", sub: "Compared with your deed by an attorney", state: "done" });
  }
  return lines;
}

// ---- funding review ----------------------------------------------------------

export type AssetId = "home" | "bank" | "beneficiary";
export type BankStage = "waiting" | "received" | "verified";

export interface Asset {
  id: AssetId;
  name: string;
  kind: string;
  /** What the evidence for this asset is called. */
  evidence: string;
  /** A question the client can keep for the meeting, where there is one. */
  question?: string;
}

export const ASSETS: readonly Asset[] = [
  { id: "home", name: "Florida home", kind: "Property", evidence: "Recording receipt" },
  { id: "bank", name: "Bank account", kind: "Account", evidence: "Letter from the institution" },
  { id: "beneficiary", name: "Beneficiary designation", kind: "Form", evidence: "Designation form", question: "Does the beneficiary form on each account still fit my plan?" },
];

export const isAsset = (v: unknown): v is AssetId => typeof v === "string" && ASSETS.some((a) => a.id === v);
export const assetOf = (id: AssetId): Asset => ASSETS.find((a) => a.id === id) as Asset;

export interface AssetStatus {
  /** The word on the badge. */
  badge: "Verified" | "Waiting" | "Received" | "Review";
  /** The line under the asset's name. */
  sub: string;
  /** The word beside the evidence. */
  evidence: "Reviewed" | "Requested" | "With the attorney" | "Not reviewed yet";
  /** What happens next, and who does it. */
  next: string;
  verified: boolean;
}

/**
 * Where each asset stands. Signing the trust verifies nothing: an asset is
 * verified only when its own evidence has been reviewed.
 */
export function assetStatus(state: PortalState, id: AssetId): AssetStatus {
  if (id === "home") return { badge: "Verified", sub: "Recorded copy reviewed", evidence: "Reviewed", next: "Nothing more is needed for this asset.", verified: true };
  if (id === "bank") {
    if (state.bank === "verified") return { badge: "Verified", sub: "Institution letter reviewed", evidence: "Reviewed", next: "Nothing more is needed for this asset.", verified: true };
    if (state.bank === "received") return { badge: "Received", sub: "Letter received. Attorney review in progress", evidence: "With the attorney", next: "The attorney reads the letter. Nothing for you to do yet.", verified: false };
    return { badge: "Waiting", sub: "Institution response requested", evidence: "Requested", next: "The bank has been asked how the account is titled. Share its letter when it arrives.", verified: false };
  }
  return { badge: "Review", sub: "Attorney review needed", evidence: "Not reviewed yet", next: "An attorney goes through the form with you. It is reviewed, not retitled.", verified: false };
}

/** "1 of 3 items has reviewed evidence." */
export function fundingSummary(state: PortalState): { done: number; total: number; text: string } {
  const done = ASSETS.filter((a) => assetStatus(state, a.id).verified).length;
  return { done, total: ASSETS.length, text: `${done} of ${ASSETS.length} items ${done === 1 ? "has" : "have"} reviewed evidence.` };
}

/** The next asset that still needs something, after the one that is open. Null when every asset is verified. */
export function nextAsset(state: PortalState): AssetId | null {
  const at = ASSETS.findIndex((a) => a.id === state.asset);
  for (let i = 1; i <= ASSETS.length; i += 1) {
    const a = ASSETS[(at + i) % ASSETS.length];
    if (!assetStatus(state, a.id).verified) return a.id;
  }
  return null;
}

// ---- preparing a successor ---------------------------------------------------

/** The three things settled before anyone is invited to the trustee guide. */
export const SUCCESSOR_CHECKS = [
  { id: "eligibility", title: "Confirm eligibility", sub: "Office confirmation required", detail: "The office confirms whether your engagement includes the guide before anything is offered." },
  { id: "recipient", title: "Verify the intended recipient", sub: "Permission and identity review", detail: "The person you name is checked, and agrees, before they are invited. Being named in a plan gives nobody access." },
  { id: "terms", title: "Check terms and cost", sub: "Show the current product terms", detail: "The guide is a separate product with its own terms. Read the current ones on its own site before you decide." },
] as const;

/** The one thing a client can ask from this screen. Prepared words, like every reply in the preview. */
export const SUCCESSOR_ASK = "Please tell me whether the trustee guide is open to me.";

/** Generic orientation: what a future trustee tends to ask. No fact of any matter is in it. */
export const GUIDE_QUESTIONS = [
  "Where are the signed documents kept, and who can reach them?",
  "Which attorney should I call first?",
  "Who has to be told, and in what order?",
  "What may I do on my own, and what needs advice first?",
  "What should I keep a record of from the first day?",
] as const;

// ---- a year in review --------------------------------------------------------

export type Reminders = "on" | "skipped" | "off";
export const isReminders = (v: unknown): v is Reminders => v === "on" || v === "skipped" || v === "off";

/** One change opens one question. It rewrites nothing. */
export const CHANGES = [
  { id: "home", title: "A move or new property", sub: "Revisit ownership questions", question: "I have moved or bought property. Does my plan still fit what I own?" },
  { id: "family", title: "A change in your family", sub: "Review names and roles", question: "My family has changed. Are the people named in my plan still right?" },
] as const;

/** The line that says where the yearly check-in stands. */
export function checkinNotice(state: PortalState): string {
  const asked = state.kept.filter((id) => id.startsWith("change-")).length;
  if (asked > 0) return `${asked === 1 ? "One question is" : "Two questions are"} on your list for a review call.`;
  if (state.reminders === "skipped") return "Skipped for this year. You will be asked again next year.";
  if (state.reminders === "off") return "Yearly reminders are off. You can turn them on again here.";
  return "Nothing is sent until you choose. One change opens one question.";
}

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
  /** The one-time request to ask the title company for a recording status. */
  title: TitleChoice;
  /** Where the recording evidence for the home stands. */
  record: RecordStage;
  /** The asset open in the funding review. */
  asset: AssetId;
  /** Where the bank's confirmation stands. */
  bank: BankStage;
  /** The client asked the office whether the trustee guide is open to them. */
  successorAsked: boolean;
  /** The yearly check-in: on, skipped for this year, or turned off. */
  reminders: Reminders;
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
  title: "unasked",
  record: "pending",
  asset: "home",
  bank: "waiting",
  successorAsked: false,
  reminders: "on",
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
  | { type: "title-allow" }
  | { type: "title-separate" }
  | { type: "title-revoke" }
  | { type: "record-arrives" }
  | { type: "record-settled" }
  | { type: "asset"; id: AssetId }
  | { type: "bank-sent" }
  | { type: "bank-verified" }
  | { type: "successor-ask" }
  | { type: "reminders"; value: Reminders }
  | { type: "reset" };

const toggle = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** Every question a client can keep, with where it came from. */
export const QUESTIONS: readonly { id: string; text: string; from: string }[] = [
  ...DRAFT_NOTES.map((n) => ({ id: `note-${n.id}`, text: n.question, from: `Attorney note · paragraph ${n.paragraph}` })),
  ...ROLES.map((r) => ({ id: `role-${r.id}`, text: r.question, from: `People in your plan · ${r.label}` })),
  ...ASSETS.filter((a) => a.question).map((a) => ({ id: `asset-${a.id}`, text: a.question as string, from: `Funding review · ${a.name}` })),
  ...CHANGES.map((c) => ({ id: `change-${c.id}`, text: c.question, from: "A year in review" })),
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
    case "keep": {
      if (!QUESTION_IDS.has(action.id)) return state;
      const kept = toggle(state.kept, action.id);
      // Naming a change is asking for a review this year, so a skipped check-in is on again.
      const asked = action.id.startsWith("change-") && kept.includes(action.id);
      return { ...state, kept, reminders: asked ? "on" : state.reminders };
    }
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

    // The title company: nothing is asked for unless the client allows one request, and the client can take that back.
    case "title-allow":
      return state.title === "allowed" ? state : { ...state, title: "allowed" };
    case "title-separate":
      return state.title === "unasked" ? { ...state, title: "separate" } : state;
    case "title-revoke":
      return state.title === "allowed" ? { ...state, title: "revoked" } : state;
    // A status can only arrive while the request stands. Revoking stops what comes next.
    case "record-arrives":
      return state.title === "allowed" && state.record === "pending" ? { ...state, record: "differs" } : state;
    // The law firm settles a record it already holds, whatever the client has since decided about sharing.
    case "record-settled":
      return state.record === "differs" ? { ...state, record: "verified" } : state;

    case "asset":
      return isAsset(action.id) ? { ...state, asset: action.id } : state;
    case "bank-sent":
      return state.bank === "waiting" ? { ...state, bank: "received" } : state;
    case "bank-verified":
      return state.bank === "received" ? { ...state, bank: "verified" } : state;

    case "successor-ask":
      return state.successorAsked ? state : { ...state, successorAsked: true };

    case "reminders": {
      if (!isReminders(action.value)) return state;
      // "Everything feels current" takes this year's review questions off the list.
      const quiet = action.value !== "on";
      return { ...state, reminders: action.value, kept: quiet ? state.kept.filter((id) => !id.startsWith("change-")) : state.kept };
    }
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
  if (state.record === "verified") lines.push({ id: "record-ok", title: "Recording", sub: "Confirmed by an attorney", view: "timelines" });
  if (state.record === "differs") lines.push({ id: "record-review", title: "Recording", sub: "A record needs review", view: "record" });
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
    ...parseLater(v),
  };
}

/** The later screens' part of the kept state, read with the same care: a value that is not the preview's own is dropped. */
function parseLater(v: Record<string, unknown>): Pick<PortalState, "title" | "record" | "asset" | "bank" | "successorAsked" | "reminders"> {
  const title: TitleChoice = v.title === "separate" || v.title === "allowed" || v.title === "revoked" ? v.title : "unasked";
  const asked: RecordStage = v.record === "differs" || v.record === "verified" ? v.record : "pending";
  // A record cannot be in the file if no request was ever allowed.
  const record: RecordStage = title === "allowed" || title === "revoked" ? asked : "pending";
  return {
    title,
    record,
    asset: isAsset(v.asset) ? v.asset : "home",
    bank: v.bank === "received" || v.bank === "verified" ? v.bank : "waiting",
    successorAsked: v.successorAsked === true,
    reminders: isReminders(v.reminders) ? v.reminders : "on",
  };
}
