/**
 * Content for the two preparation tools: the meeting planner and the home in
 * four layers. Both help a visitor arrive with good questions. Neither says
 * which document a person needs; that is the attorney's job, on the call.
 */

export interface PlannerTopic {
  id: "home" | "accounts" | "roles";
  tab: string;
  question: string;
  body: string;
  will: { id: string; title: string; ask: string };
  trust: { id: string; title: string; ask: string };
}

export const PLANNER_TOPICS: readonly PlannerTopic[] = [
  {
    id: "home",
    tab: "My home",
    question: "Who owns the property today?",
    body: "A lawyer can review the deed with you and discuss how it fits with your documents.",
    will: { id: "home-will", title: "Ask about a will", ask: "How would my will affect this property?" },
    trust: { id: "home-trust", title: "Ask about a trust", ask: "Would ownership of my home need to change?" },
  },
  {
    id: "accounts",
    tab: "Accounts",
    question: "Who is named on each account?",
    body: "Bank, retirement and insurance accounts often pass by a beneficiary form, not by a will. A lawyer can go through the list with you.",
    will: { id: "accounts-will", title: "Ask about a will", ask: "Which of my accounts would a will actually reach?" },
    trust: { id: "accounts-trust", title: "Ask about a trust", ask: "Should any account name the trust?" },
  },
  {
    id: "roles",
    tab: "Family roles",
    question: "Who would step in for you?",
    body: "Every plan names people: someone for money, someone for medical decisions and someone to carry the plan out.",
    will: { id: "roles-will", title: "Ask about a will", ask: "Who should carry out my will, and who would be guardian?" },
    trust: { id: "roles-trust", title: "Ask about a trust", ask: "Who should be my successor trustee, and who is the backup?" },
  },
];

export interface HomeLayer {
  n: "01" | "02" | "03" | "04";
  id: string;
  name: string;
  short: string;
  /** The question a visitor saves for the call. */
  question: string;
  looksAt: string;
  missing: string;
}

export const HOME_LAYERS: readonly HomeLayer[] = [
  {
    n: "01",
    id: "layer-deed",
    name: "Current deed",
    short: "Who is listed as an owner?",
    question: "Who is listed as an owner on my deed today, and how do they hold title?",
    looksAt: "The most recent recorded deed: the names on it and the words that follow them.",
    missing: "A copy of the recorded deed. The county's official records usually have it.",
  },
  {
    n: "02",
    id: "layer-trust",
    name: "Trust",
    short: "How do the documents fit together?",
    question: "Does my trust, or my will, actually cover this home?",
    looksAt: "Whether the home was transferred into the trust, and what the trust and the will say about it.",
    missing: "The signed trust, and any deed that moved the home into it.",
  },
  {
    n: "03",
    id: "layer-recording",
    name: "Recording",
    short: "Which record confirms a change?",
    question: "Which recorded document confirms the change I believe was made?",
    looksAt: "The county's official records, for a deed recorded after the signing.",
    missing: "The recorded copy with its instrument number. A signed deed is not proof that it was recorded.",
  },
  {
    n: "04",
    id: "layer-aftercare",
    name: "Aftercare",
    short: "What if life changes?",
    question: "What should I review after a marriage, a move, a sale or a death in the family?",
    looksAt: "Whether the people and the property named in your documents still match your life.",
    missing: "A date for the next review.",
  },
];

/**
 * How far below the house each layer is drawn, in drawing units. Spread apart,
 * each layer can be read on its own; stacked, they sit together as one home
 * with one set of papers behind it. The order never changes.
 */
export const LAYER_DEPTHS: readonly number[] = [0, 1.15, 2.3, 3.45];
export const STACKED_SHARE = 0.16;

export function layerDepth(index: number, stacked: boolean): number {
  return (LAYER_DEPTHS[index] ?? 0) * (stacked ? STACKED_SHARE : 1);
}

/** The words on the button that moves to the next layer. */
export function exploreLabel(nextIndex: number): string {
  const name = HOME_LAYERS[nextIndex % HOME_LAYERS.length].name.toLowerCase();
  return name === "aftercare" ? "Explore aftercare" : `Explore the ${name}`;
}
