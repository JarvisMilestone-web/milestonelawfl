/**
 * "Has the deed been recorded?": one fictional file, followed from a signed
 * deed to a recording an attorney has checked.
 *
 * The example is built on three rules:
 *   1. A signed deed never marks itself recorded. Only evidence does.
 *   2. Evidence is not proof until an attorney has compared it with the deed.
 *      If the two disagree, the file stays open.
 *   3. The title company is a separate company. It may send a recording
 *      status only if the client allows it, and the client can withdraw that.
 *
 * Everything here is fixed sample content. Nothing is typed, nothing is
 * uploaded and nothing leaves the visitor's browser.
 */

export const RECORD_SAMPLE = {
  matter: "M-047",
  household: "Taylor household",
  property: "One property",
  /** What the signed deed says. Fictional. */
  deed: { parcel: "4142-10-0410", grantee: "Alex Taylor" },
  /** The first receipt carries a transposed parcel reference; the corrected one matches. */
  receipt: { instrument: "118204477", wrongParcel: "4142-10-0140" },
} as const;

export type ReceiptSource = "none" | "office" | "title";

export interface RecordState {
  /** The client allowed the title company to send a recording status, and nothing else. */
  sharing: boolean;
  /** Where the recording receipt on file came from. */
  receipt: ReceiptSource;
  /** The receipt and the deed disagree, and nobody has settled it yet. */
  mismatch: boolean;
  /** A corrected receipt has replaced the first one. */
  corrected: boolean;
  /** An attorney compared the receipt with the signed deed. */
  verified: boolean;
  /** What happened, oldest first. */
  log: LogId[];
}

export type LogId = "submitted" | "allowed" | "withdrawn" | "receipt-office" | "receipt-title" | "flagged" | "resolved" | "verified";

export const LOG_TEXT: Record<LogId, string> = {
  submitted: "Signed deed submitted. Recording evidence is pending.",
  allowed: "Client allowed a recording status from the title company. Nothing else is shared.",
  withdrawn: "Client withdrew the permission. Future updates stop. Evidence on file stays.",
  "receipt-office": "Staff attached a recording receipt received through an approved channel.",
  "receipt-title": "A recording status arrived from the title company, with its receipt.",
  flagged: "The property reference on the receipt does not match the deed. Recording is not confirmed.",
  resolved: "A corrected receipt replaced the first. The references now match.",
  verified: "An attorney compared the receipt with the signed deed. Recording is confirmed.",
};

export const RECORD_START: RecordState = {
  sharing: false,
  receipt: "none",
  mismatch: false,
  corrected: false,
  verified: false,
  log: ["submitted"],
};

export type RecordAction =
  | { type: "allow" }
  | { type: "withdraw" }
  | { type: "receipt" }
  | { type: "flag" }
  | { type: "resolve" }
  | { type: "verify" }
  | { type: "restart" };

export type RecordActionType = RecordAction["type"];

/** Whether an action can be taken now. The screen dims what cannot. */
export function canDo(state: RecordState, type: RecordActionType): boolean {
  switch (type) {
    case "allow":
      return !state.sharing;
    case "withdraw":
      return state.sharing;
    case "receipt":
      return state.receipt === "none";
    case "flag":
      // A reference can only be questioned while there is a receipt nobody has signed off.
      return state.receipt !== "none" && !state.mismatch && !state.corrected && !state.verified;
    case "resolve":
      return state.mismatch;
    case "verify":
      // The rule the example exists to show: no receipt, or an open mismatch, and the file stays open.
      return state.receipt !== "none" && !state.mismatch && !state.verified;
    case "restart":
      return true;
  }
}

export function recordReducer(state: RecordState, action: RecordAction): RecordState {
  if (action.type === "restart") return RECORD_START;
  if (!canDo(state, action.type)) return state;
  const note = (id: LogId): LogId[] => [...state.log, id];
  switch (action.type) {
    case "allow":
      return { ...state, sharing: true, log: note("allowed") };
    case "withdraw":
      // Withdrawing stops what comes next. It does not reach back into the law firm's file.
      return { ...state, sharing: false, log: note("withdrawn") };
    case "receipt": {
      const source: ReceiptSource = state.sharing ? "title" : "office";
      return { ...state, receipt: source, log: note(source === "title" ? "receipt-title" : "receipt-office") };
    }
    case "flag":
      return { ...state, mismatch: true, log: note("flagged") };
    case "resolve":
      return { ...state, mismatch: false, corrected: true, log: note("resolved") };
    case "verify":
      return { ...state, verified: true, log: note("verified") };
  }
}

export type StepState = "done" | "now" | "held" | "later";

export interface RecordStep {
  id: "signed" | "submitted" | "receipt" | "verified";
  label: string;
  state: StepState;
}

/** The four steps across the top. Signing and submitting are behind this file; the other two are the example. */
export function recordSteps(state: RecordState): RecordStep[] {
  const has = state.receipt !== "none";
  return [
    { id: "signed", label: "Signed", state: "done" },
    { id: "submitted", label: "Submitted", state: "done" },
    { id: "receipt", label: "Receipt on file", state: !has ? "now" : state.mismatch ? "held" : "done" },
    { id: "verified", label: "Lawyer verified", state: state.verified ? "done" : has && !state.mismatch ? "now" : "later" },
  ];
}

/** True only once an attorney has confirmed the recording. Nothing else makes a file say "recorded". */
export const isRecorded = (state: RecordState): boolean => state.verified && state.receipt !== "none" && !state.mismatch;

export interface ClientCard {
  n: "02" | "03" | "04";
  title: string;
  body: string;
  next: string;
  tone: "waiting" | "review" | "held" | "done";
}

/** What the client sees. It never runs ahead of what the firm has confirmed. */
export function clientCard(state: RecordState): ClientCard {
  if (isRecorded(state)) {
    return {
      n: "04",
      title: "Recorded and verified",
      body: "An attorney compared the recording receipt with your signed deed. Your file now shows the recording reference.",
      next: "Nothing more is needed from you",
      tone: "done",
    };
  }
  if (state.mismatch) {
    return {
      n: "03",
      title: "A record needs review",
      body: "The receipt and your deed do not show the same property reference. Your file is not marked recorded until an attorney settles it.",
      next: "The office checks the reference",
      tone: "held",
    };
  }
  if (state.receipt !== "none") {
    return {
      n: "03",
      title: "Receipt on file",
      body: "The firm holds a recording receipt. An attorney compares it with your signed deed before your file says recorded.",
      next: "Attorney review",
      tone: "review",
    };
  }
  return {
    n: "02",
    title: "Waiting for proof",
    body: "Your deed was submitted. The firm needs a receipt before it can confirm recording.",
    next: "Staff follows up for evidence",
    tone: "waiting",
  };
}

export interface ProviderCard {
  title: string;
  body: string;
  action: { type: "allow" | "withdraw"; label: string };
}

/** The separate title provider: off unless the client turns it on, and never more than a status. */
export function providerCard(state: RecordState): ProviderCard {
  return state.sharing
    ? {
        title: "Status only",
        body: "The title company may send one thing: whether the deed was recorded. No documents, messages or fees cross over.",
        action: { type: "withdraw", label: "Withdraw permission" },
      }
    : {
        title: "No shared status",
        body: "You can keep the firms separate. The legal file can still be reviewed manually.",
        action: { type: "allow", label: "Allow status only" },
      };
}

export interface StaffCard {
  title: string;
  body: string;
  /** The one action the staff panel puts first, or null when the file is complete. */
  primary: RecordActionType | null;
}

export function staffCard(state: RecordState): StaffCard {
  if (isRecorded(state)) {
    return { title: "File complete", body: "The receipt is verified and the client can see the recording reference. Restart to run the example again.", primary: null };
  }
  if (state.mismatch) {
    return {
      title: "Settle the mismatch",
      body: "The parcel reference on the receipt differs from the deed. Recording cannot be confirmed until a corrected receipt is on file.",
      primary: "resolve",
    };
  }
  if (state.receipt !== "none") {
    return {
      title: "Review the receipt",
      body: "Compare the instrument number, the name and the parcel reference with the signed deed. Confirm only if all three agree.",
      primary: "verify",
    };
  }
  return state.sharing
    ? {
        title: "Collect evidence",
        body: "Status path open. A recording status from the title company can arrive on its own. An attorney still reviews it.",
        primary: "receipt",
      }
    : {
        title: "Collect evidence",
        body: "Manual path available. Staff can attach the receipt supplied through an approved channel.",
        primary: "receipt",
      };
}

/** The words on each staff button, which change with the state of the file. */
export function actionLabel(state: RecordState, type: RecordActionType): string {
  switch (type) {
    case "receipt":
      return state.receipt !== "none" ? "Receipt on file" : state.sharing ? "Receive sample status" : "Add sample receipt";
    case "verify":
      return state.verified ? "Attorney review confirmed" : "Confirm attorney review";
    case "flag":
      return state.corrected ? "Mismatch settled" : state.mismatch ? "Mismatch flagged" : "Flag a mismatch";
    case "resolve":
      return "Attach corrected receipt";
    case "allow":
      return "Allow status only";
    case "withdraw":
      return "Withdraw permission";
    case "restart":
      return "Restart example";
  }
}

export interface Comparison {
  rows: { label: string; deed: string; receipt: string | null; match: boolean | null }[];
  /** All three agree, one does not, or there is nothing to compare yet. */
  verdict: "nothing" | "match" | "mismatch";
}

/** The deed beside the receipt, line by line: what an attorney actually checks. */
export function comparison(state: RecordState): Comparison {
  const has = state.receipt !== "none";
  const parcel = state.mismatch ? RECORD_SAMPLE.receipt.wrongParcel : RECORD_SAMPLE.deed.parcel;
  const rows = [
    { label: "Name on the deed", deed: RECORD_SAMPLE.deed.grantee, receipt: has ? RECORD_SAMPLE.deed.grantee : null },
    { label: "Parcel reference", deed: RECORD_SAMPLE.deed.parcel, receipt: has ? parcel : null },
    { label: "Instrument number", deed: "Given when recorded", receipt: has ? RECORD_SAMPLE.receipt.instrument : null },
  ].map((r, i) => ({ ...r, match: r.receipt === null ? null : i === 2 ? true : r.receipt === r.deed }));
  return { rows, verdict: !has ? "nothing" : rows.every((r) => r.match) ? "match" : "mismatch" };
}

/** The history as the screen shows it: newest first, numbered in the order things happened. */
export function history(state: RecordState): { n: string; text: string }[] {
  return state.log.map((id, i) => ({ n: String(i + 1).padStart(2, "0"), text: LOG_TEXT[id] })).reverse();
}

/**
 * "Play it through": the next step of the full story, or null when it is told.
 * The story takes the long road on purpose (a wrong reference, then a
 * corrected one) because that is where a signed deed and a recorded deed part.
 */
export function nextInStory(state: RecordState): RecordActionType | null {
  if (state.verified) return null;
  if (state.receipt === "none") return "receipt";
  if (state.mismatch) return "resolve";
  if (!state.corrected) return "flag";
  return "verify";
}
