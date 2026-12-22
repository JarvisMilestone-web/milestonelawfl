/**
 * Content and rules for the preparation checklist, "What to have ready".
 *
 * A visitor says what the call is about and ticks what applies to them. The
 * list answers with what to have nearby, what to know or decide, and what to
 * ask the office. It never says which document a person needs and never asks
 * for a document to be sent: gathering is preparation, and the attorney
 * decides what to read.
 *
 * Everything here is general. Where the firm's own practice decides the
 * answer (who acts as a witness, who must attend), the list gives the visitor
 * the question to ask, not an answer.
 */

export type MatterId = "will" | "trust" | "deed" | "closing";
export type StageId = "call" | "signing";
export type FactId = "partner" | "children" | "home" | "existing" | "selling" | "association" | "signed";
export type GroupId = "have" | "know" | "ask";

/** The topics the booking page accepts in its address. */
export type BookingTopic = "wills-trusts" | "deed-review" | "real-estate";

export interface Matter {
  id: MatterId;
  label: string;
  sub: string;
  /** How the list's heading names it: "the first call about …". */
  about: string;
  topic: BookingTopic;
}

export const MATTERS: readonly Matter[] = [
  { id: "will", label: "A will", sub: "And the documents that go with it", about: "a will", topic: "wills-trusts" },
  { id: "trust", label: "A living trust", sub: "Terms, ownership and funding", about: "a living trust", topic: "wills-trusts" },
  { id: "deed", label: "A deed", sub: "Add, remove or change a name on a Florida property", about: "a deed", topic: "deed-review" },
  { id: "closing", label: "A purchase or sale", sub: "A contract or a closing", about: "a purchase or sale", topic: "real-estate" },
];

export interface Fact {
  id: FactId;
  label: string;
  matters: readonly MatterId[];
}

export const FACTS: readonly Fact[] = [
  { id: "partner", label: "I am married", matters: ["will", "trust", "deed"] },
  { id: "children", label: "I have children under 18", matters: ["will", "trust"] },
  { id: "home", label: "I own real estate in Florida", matters: ["will", "trust"] },
  { id: "existing", label: "I already have a will or trust", matters: ["will", "trust", "deed"] },
  { id: "signed", label: "The contract is already signed", matters: ["closing"] },
  { id: "selling", label: "I am the seller", matters: ["closing"] },
  { id: "association", label: "It is a condo or in a homeowners association", matters: ["closing"] },
];

export const GROUPS: Record<GroupId, { title: string; blurb: string }> = {
  have: { title: "Have nearby", blurb: "To read from if you are asked. Nothing needs to be sent." },
  know: { title: "Know or decide", blurb: "The attorney will ask. A first answer is enough." },
  ask: { title: "Ask the office", blurb: "Keep the ones you want on your agenda." },
};

export const GROUP_ORDER: readonly GroupId[] = ["have", "know", "ask"];

export interface ChecklistItem {
  id: string;
  stage: StageId;
  group: GroupId;
  /** The thing to have or know; for the "ask" group, the question itself. */
  text: string;
  why: string;
  matters: readonly MatterId[];
  /** Shown only when the visitor ticked this. */
  fact?: FactId;
  /** Shown only when the visitor did not tick this. */
  unless?: FactId;
  link?: { href: string; label: string };
}

const PLAN: readonly MatterId[] = ["will", "trust"];
const ALL: readonly MatterId[] = ["will", "trust", "deed", "closing"];

export const CHECKLIST: readonly ChecklistItem[] = [
  // ---- the first call ---------------------------------------------------------
  {
    id: "c-questions",
    stage: "call",
    group: "have",
    text: "Your questions, written down",
    why: "Twenty minutes goes quickly. The meeting planner builds the list with you.",
    matters: ALL,
    link: { href: "/tools/meeting-planner/", label: "Open the meeting planner" },
  },
  {
    id: "c-existing",
    stage: "call",
    group: "have",
    text: "Your current will or trust",
    why: "The attorney may ask what it says and when it was signed. Keep it with you; do not send it unless you are asked.",
    matters: ["will", "trust", "deed"],
    fact: "existing",
  },
  {
    id: "c-deed-copy",
    stage: "call",
    group: "have",
    text: "The most recent recorded deed, or the property's address and folio number",
    why: "The county's official records usually have the deed. The folio number is printed on the property tax bill.",
    matters: ["deed"],
  },
  {
    id: "c-deed-copy-trust",
    stage: "call",
    group: "have",
    text: "The address of each property, and the deed if you can find it",
    why: "A trust only governs property that is moved into it, so the attorney will ask how each one is owned today.",
    matters: ["trust"],
    fact: "home",
  },
  {
    id: "c-contract",
    stage: "call",
    group: "have",
    text: "The signed contract, with every addendum and counteroffer",
    why: "Deadlines are counted from the contract's effective date, so the complete signed set matters.",
    matters: ["closing"],
    fact: "signed",
  },
  {
    id: "c-contract-draft",
    stage: "call",
    group: "have",
    text: "The draft contract or the listing, if there is one",
    why: "A question is easier to settle before a contract is signed than after.",
    matters: ["closing"],
    unless: "signed",
  },
  {
    id: "c-association",
    stage: "call",
    group: "have",
    text: "The association's name and any documents you were given",
    why: "Condominium and homeowners association papers can carry review periods of their own.",
    matters: ["closing"],
    fact: "association",
  },
  {
    id: "c-seller-papers",
    stage: "call",
    group: "have",
    text: "Your earlier title insurance policy and survey, if you kept them",
    why: "They can save time when the closing is prepared.",
    matters: ["closing"],
    fact: "selling",
  },
  {
    id: "c-names",
    stage: "call",
    group: "know",
    text: "The full legal name of each person involved, spelled as on their ID",
    why: "Documents are prepared from these spellings.",
    matters: ALL,
  },
  {
    id: "c-representative",
    stage: "call",
    group: "know",
    text: "Who you would trust to carry out your wishes, and a second choice",
    why: "A will names a personal representative and a trust names a successor trustee. The backup matters as much as the first choice.",
    matters: PLAN,
  },
  {
    id: "c-decisions",
    stage: "call",
    group: "know",
    text: "Who could make money and medical decisions for you if you could not",
    why: "An estate plan usually includes a power of attorney and a healthcare surrogate, and each one names a person.",
    matters: PLAN,
  },
  {
    id: "c-guardian",
    stage: "call",
    group: "know",
    text: "Who you would want as guardian for your children, and a second choice",
    why: "A will is where a parent can name a guardian.",
    matters: PLAN,
    fact: "children",
  },
  {
    id: "c-assets",
    stage: "call",
    group: "know",
    text: "A rough list of what you own: a home, accounts, insurance, a business",
    why: "Kinds and rough values are enough. Statements and account numbers are not needed for this call.",
    matters: PLAN,
  },
  {
    id: "c-beneficiaries",
    stage: "call",
    group: "know",
    text: "Who is named as beneficiary on retirement accounts and life insurance, if you know",
    why: "Those accounts often pass by the beneficiary form, not by a will.",
    matters: PLAN,
  },
  {
    id: "c-owners",
    stage: "call",
    group: "know",
    text: "Whose names are on the deed to each property",
    why: "How a home is owned is part of what a will or a trust can do with it.",
    matters: ["will"],
    fact: "home",
  },
  {
    id: "c-marital-agreement",
    stage: "call",
    group: "know",
    text: "Whether you and your spouse signed a prenuptial or postnuptial agreement",
    why: "The attorney will ask, because it can bear on the plan.",
    matters: PLAN,
    fact: "partner",
  },
  {
    id: "c-deed-change",
    stage: "call",
    group: "know",
    text: "Who is on the deed today, and who should be on it afterward",
    why: "The attorney compares what you want with what the recorded deed says.",
    matters: ["deed"],
  },
  {
    id: "c-deed-home",
    stage: "call",
    group: "know",
    text: "Whether you live in the property as your main home",
    why: "Florida treats a main home differently from other property.",
    matters: ["deed"],
  },
  {
    id: "c-deed-spouse",
    stage: "call",
    group: "know",
    text: "Whether your spouse is on the deed today",
    why: "For a married owner, the attorney will ask about both spouses.",
    matters: ["deed"],
    fact: "partner",
  },
  {
    id: "c-deed-mortgage",
    stage: "call",
    group: "know",
    text: "Whether the property has a mortgage",
    why: "A lender's terms can matter when ownership changes.",
    matters: ["deed"],
  },
  {
    id: "c-dates",
    stage: "call",
    group: "know",
    text: "The dates you know: effective date, end of the inspection period, closing date",
    why: "Say at the start of the call if any of them is close or has passed.",
    matters: ["closing"],
  },
  {
    id: "c-loan",
    stage: "call",
    group: "know",
    text: "Whether you are paying cash or using a loan, and the lender's name",
    why: "A loan adds its own dates and conditions to the contract.",
    matters: ["closing"],
    unless: "selling",
  },
  {
    id: "c-ask-fee",
    stage: "call",
    group: "ask",
    text: "What would the fee be for my situation, and what does it include?",
    why: "The firm publishes flat fees. The call is the place to confirm which one fits.",
    matters: ALL,
    link: { href: "/pricing/", label: "See the published fees" },
  },
  {
    id: "c-ask-next",
    stage: "call",
    group: "ask",
    text: "If I decide to go ahead, what happens after this call?",
    why: "The call itself creates no engagement. Ask what would, and what the firm needs from you first.",
    matters: ALL,
  },
  {
    id: "c-ask-time",
    stage: "call",
    group: "ask",
    text: "How long does this usually take from here?",
    why: "Timing depends on your decisions and on how quickly information comes back.",
    matters: ["will", "trust", "deed"],
  },
  {
    id: "c-ask-deadline",
    stage: "call",
    group: "ask",
    text: "Which of my contract's dates should I be watching?",
    why: "The attorney reads the dates from your contract, not from a general rule.",
    matters: ["closing"],
  },

  // ---- signing day, or closing day ---------------------------------------------
  {
    id: "s-id",
    stage: "signing",
    group: "have",
    text: "A current government-issued photo ID for each person signing",
    why: "A notary has to identify each signer. An expired ID can stop a signing.",
    matters: ALL,
  },
  {
    id: "s-draft",
    stage: "signing",
    group: "have",
    text: "Your draft, read all the way through, with anything unclear marked",
    why: "Signing day is for signing. Questions are easier to settle before it.",
    matters: PLAN,
  },
  {
    id: "s-funding-list",
    stage: "signing",
    group: "have",
    text: "The list of accounts and property the trust is meant to hold",
    why: "A trust only governs what is moved into it. The attorney goes through the list with you.",
    matters: ["trust"],
  },
  {
    id: "s-keys",
    stage: "signing",
    group: "have",
    text: "Keys, remotes and access codes for the buyer",
    why: "They change hands at closing unless the contract says otherwise.",
    matters: ["closing"],
    fact: "selling",
  },
  {
    id: "s-names",
    stage: "signing",
    group: "know",
    text: "That every name in the draft is spelled correctly",
    why: "A misspelled name is the most common correction, and the easiest to catch in advance.",
    matters: ["will", "trust", "deed"],
  },
  {
    id: "s-signers",
    stage: "signing",
    group: "know",
    text: "That everyone who must sign can attend",
    why: "If someone cannot, tell the office before signing day, not on it.",
    matters: ["deed", "closing"],
  },
  {
    id: "s-wire",
    stage: "signing",
    group: "know",
    text: "Wiring instructions, confirmed by phone on a number you already trust",
    why: "Criminals send convincing fake wiring instructions by email. Never rely on an email alone.",
    matters: ["closing"],
  },
  {
    id: "s-funds",
    stage: "signing",
    group: "know",
    text: "The exact amount due, how it must be paid, and how early it must arrive",
    why: "The closing agent gives the final figure. A personal check is usually not accepted for it.",
    matters: ["closing"],
    unless: "selling",
  },
  {
    id: "s-ask-witness",
    stage: "signing",
    group: "ask",
    text: "Who will act as witnesses at my signing?",
    why: "Florida signings of this kind are witnessed. Ask whether the office arranges it.",
    matters: ["will", "trust", "deed"],
  },
  {
    id: "s-ask-spouse",
    stage: "signing",
    group: "ask",
    text: "Does my spouse need to come to the signing?",
    why: "It depends on the document and on how property is owned. The office will tell you.",
    matters: ["will", "trust", "deed"],
    fact: "partner",
  },
  {
    id: "s-ask-originals",
    stage: "signing",
    group: "ask",
    text: "Where should I keep the signed originals?",
    why: "An original that cannot be found causes problems later. Ask what the firm recommends.",
    matters: PLAN,
  },
  {
    id: "s-ask-recording",
    stage: "signing",
    group: "ask",
    text: "Who records the deed, and how will I know it was recorded?",
    why: "A signed deed is not proof that it was recorded.",
    matters: ["deed"],
    link: { href: "/tools/home-layers/", label: "See the home in four layers" },
  },
  {
    id: "s-ask-agent",
    stage: "signing",
    group: "ask",
    text: "Who is the closing agent, and who do I call on closing day?",
    why: "The closing is handled by a title or closing agent, which can be a separate company from the law firm.",
    matters: ["closing"],
    link: { href: "/title-company/", label: "About Milestone Title, a separate company" },
  },
];

const MATTER_IDS = MATTERS.map((m) => m.id);
const FACT_IDS = FACTS.map((f) => f.id);
const ITEM_IDS = new Set(CHECKLIST.map((i) => i.id));

export const isMatter = (v: unknown): v is MatterId => typeof v === "string" && (MATTER_IDS as string[]).includes(v);
export const isStage = (v: unknown): v is StageId => v === "call" || v === "signing";
export const isFact = (v: unknown): v is FactId => typeof v === "string" && (FACT_IDS as string[]).includes(v);

export const matterOf = (id: MatterId): Matter => MATTERS.find((m) => m.id === id) as Matter;

/** The list that fits a booking topic, or null when the topic does not say ("help me choose"). */
export function matterForTopic(topic: string): MatterId | null {
  const found = MATTERS.find((m) => m.topic === topic);
  // Two subjects share the estate-planning topic; a will is the broader list of the two.
  return found ? (found.topic === "wills-trusts" ? "will" : found.id) : null;
}

/** The address of the list, opened on the right subject when the subject is known. */
export function readyHref(topic?: string | null): string {
  const matter = topic ? matterForTopic(topic) : null;
  return matter ? `/tools/what-to-bring/?for=${matter}` : "/tools/what-to-bring/";
}

/** The things a visitor can tick for this kind of call. */
export const factsFor = (matter: MatterId): Fact[] => FACTS.filter((f) => f.matters.includes(matter));

/** What the second day is called: a closing is not a signing appointment. */
export const stageLabel = (matter: MatterId, stage: StageId): string =>
  stage === "call" ? "The first call" : matter === "closing" ? "Closing day" : "Signing day";

/** The list for one kind of call, one day and what the visitor ticked. */
export function checklistFor(matter: MatterId, stage: StageId, facts: readonly FactId[]): ChecklistItem[] {
  const on = new Set(facts.filter((f) => factsFor(matter).some((x) => x.id === f)));
  return CHECKLIST.filter(
    (i) => i.stage === stage && i.matters.includes(matter) && (!i.fact || on.has(i.fact)) && (!i.unless || !on.has(i.unless)),
  );
}

/** How much of the list is ticked. Questions for the office are not counted: they are kept, not completed. */
export function progress(items: readonly ChecklistItem[], done: readonly string[]): { done: number; total: number } {
  const countable = items.filter((i) => i.group !== "ask");
  return { done: countable.filter((i) => done.includes(i.id)).length, total: countable.length };
}

export interface SavedChecklist {
  matter: MatterId;
  stage: StageId;
  facts: FactId[];
  done: string[];
}

export const EMPTY_CHECKLIST: SavedChecklist = { matter: "will", stage: "call", facts: [], done: [] };

/**
 * Read back what the browser kept. Anything that is not one of the list's own
 * ids is dropped, so the saved state can only ever hold the site's own words.
 */
export function parseSaved(value: unknown): SavedChecklist {
  if (!value || typeof value !== "object") return EMPTY_CHECKLIST;
  const v = value as Record<string, unknown>;
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x.slice(0, 80) : []);
  return {
    matter: isMatter(v.matter) ? v.matter : "will",
    stage: isStage(v.stage) ? v.stage : "call",
    facts: Array.from(new Set(list(v.facts).filter(isFact))),
    done: Array.from(new Set(list(v.done).filter((x): x is string => typeof x === "string" && ITEM_IDS.has(x)))),
  };
}
