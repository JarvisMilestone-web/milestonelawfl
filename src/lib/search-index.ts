import { FEES, price } from "./fees";
import { QUESTIONS } from "./questions";
import { SITE } from "./site";

/**
 * Everything the search box (Ctrl K) can find: pages, tools, fees and the
 * two ways to reach a person. Built at module load from the same data the
 * pages use, so a renamed fee or page never leaves a stale result behind.
 */

export type SearchGroup = "Start here" | "Pages" | "Tools" | "Fees" | "Questions" | "Reach us";

export interface SearchEntry {
  id: string;
  group: SearchGroup;
  title: string;
  sub?: string;
  href: string;
  /** Extra words a visitor might type that are not in the title. */
  keywords?: string;
  external?: boolean;
}

const pages: SearchEntry[] = [
  { id: "book", group: "Start here", title: "Book a free 20-minute call", sub: "An attorney calls you. No engagement is created.", href: "/schedule/", keywords: "appointment consultation schedule calendar time meeting" },
  { id: "fees", group: "Start here", title: "Compare fees", sub: "Published flat fees, from one register", href: "/pricing/", keywords: "pricing price cost how much flat fee" },
  { id: "wills", group: "Pages", title: "Wills", sub: "Guardians, gifts and a signing appointment", href: "/wills/", keywords: "last will testament guardian estate planning power of attorney living will healthcare surrogate hipaa" },
  { id: "trusts", group: "Pages", title: "Trusts", sub: "Terms, ownership and funding", href: "/trusts/", keywords: "revocable living trust pour-over trustee successor funding probate" },
  { id: "real-estate", group: "Pages", title: "Real estate law", sub: "Contracts, closings and deeds", href: "/real-estate-law/", keywords: "closing contract purchase sale deed quitclaim warranty lady bird property house condo" },
  { id: "new-home", group: "Pages", title: "Just bought a home?", sub: "You got the keys. Now check the deed.", href: "/new-home/", keywords: "new home keys closing closed moved move bought buyer house purchase after deed check homeowner" },
  { id: "complete", group: "Pages", title: "The Milestone Complete", sub: "A closing and an estate plan, engaged separately", href: "/milestone-complete/", keywords: "closing estate plan trusteeclear package home buyer" },
  { id: "title", group: "Pages", title: "Milestone Title", sub: "Title and settlement, a separate company", href: "/title-company/", keywords: "title insurance escrow settlement closing agent search" },
  { id: "attorneys", group: "Pages", title: "Attorneys", sub: "Who will answer your call", href: "/attorneys/", keywords: "lawyer neil milestone jan muroff milestone team staff bar number" },
  { id: "portal", group: "Pages", title: "Client portal preview", sub: "A sample matter with fictional people", href: "/portal/", keywords: "portal login sign in client account documents upload matter status engagement letter" },
  { id: "faq", group: "Pages", title: "Common questions", sub: "Plain answers before you call", href: "/faq/", keywords: "faq questions answers help" },
  { id: "contact", group: "Pages", title: "Contact and directions", sub: `${SITE.street}, ${SITE.city}`, href: "/contact/", keywords: "address map office directions email hours location" },
  { id: "realtor", group: "Pages", title: "Realtor legal plan", sub: "For agents and brokers", href: "/realtor-plan/", keywords: "realtor agent broker subscription partner contract review" },
  { id: "accessibility", group: "Pages", title: "Accessibility statement", href: "/accessibility-statement/", keywords: "wcag screen reader keyboard disability" },
  { id: "privacy", group: "Pages", title: "Privacy policy", href: "/privacy/", keywords: "data cookies" },
  { id: "terms", group: "Pages", title: "Terms of use", href: "/terms/", keywords: "disclaimer legal" },
];

const reach: SearchEntry[] = [
  { id: "call-broward", group: "Reach us", title: `Call ${SITE.phones.broward.display}`, sub: `Broward office line · ${SITE.hours}`, href: `tel:${SITE.phones.broward.tel}`, keywords: "phone telephone call deadline urgent speak person", external: true },
  { id: "call-dade", group: "Reach us", title: `Call ${SITE.phones.miamiDade.display}`, sub: "Miami-Dade line", href: `tel:${SITE.phones.miamiDade.tel}`, keywords: "phone telephone call miami", external: true },
  { id: "title-site", group: "Reach us", title: "Open MilestoneTitleFL.com", sub: "Calculators and title orders, on the title company's own site", href: SITE.titleSite, keywords: "closing cost calculator net sheet order title", external: true },
];

const fees: SearchEntry[] = FEES.map((f) => ({
  id: `fee-${f.id}`,
  group: "Fees" as const,
  title: `${f.name} · ${price(f)}`,
  sub: f.line,
  href: `/pricing/#${f.id}`,
  keywords: "fee price cost how much",
}));

const questions: SearchEntry[] = QUESTIONS.map((x) => ({
  id: `q-${x.id}`,
  group: "Questions" as const,
  title: x.q,
  sub: x.a.length > 96 ? `${x.a.slice(0, 94).trimEnd()}…` : x.a,
  href: `/faq/#${x.id}`,
}));

/** Tools register themselves here as they are built. */
const tools: SearchEntry[] = [
  { id: "tool-changing", group: "Tools", title: "What's changing?", sub: "Start from a new home, a trust or your family", href: "/tools/whats-changing/", keywords: "life event buying a home new house reviewing trust family children guardian plan first call goal start" },
  { id: "tool-planner", group: "Tools", title: "Meeting planner", sub: "A will, a trust or both? Build the agenda you bring", href: "/tools/meeting-planner/", keywords: "agenda questions prepare checklist plan finder print" },
  { id: "tool-layers", group: "Tools", title: "The home in four layers", sub: "Deed, trust, recording and aftercare on a sample home", href: "/tools/home-layers/", keywords: "property guide house deed trust recording homestead" },
  { id: "tool-recorded", group: "Tools", title: "Has the deed been recorded?", sub: "Work a sample file from signing to proof", href: "/tools/deed-recorded/", keywords: "recording recorded receipt record county official records instrument number proof status signed submitted verified example" },
  { id: "tool-ready", group: "Tools", title: "What to have ready", sub: "A preparation list for the first call and for signing day", href: "/tools/what-to-bring/", keywords: "bring checklist documents prepare id identification signing closing day wire witness what do i need" },
  { id: "tool-builder", group: "Tools", title: "Scope builder", sub: "Add up the published fees for your own list", href: "/pricing/#builder", keywords: "fee calculator estimate total cost builder" },
  { id: "tools", group: "Tools", title: "All tools", sub: "Everything runs in your browser", href: "/tools/", keywords: "calculators planners" },
];

export const SEARCH_INDEX: readonly SearchEntry[] = [...pages, ...tools, ...fees, ...questions, ...reach];

/** What the box shows before anything is typed. */
export const SEARCH_DEFAULTS: readonly string[] = ["book", "fees", "wills", "trusts", "real-estate", "call-broward"];

function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9$]+/g, " ")
    .trim();
}

/**
 * Rank entries for a query. Every word typed must appear somewhere in the
 * entry; a match at the start of the title counts most.
 */
export function search(query: string, limit = 8, index: readonly SearchEntry[] = SEARCH_INDEX): SearchEntry[] {
  const q = fold(query);
  if (!q) {
    return SEARCH_DEFAULTS.map((id) => index.find((e) => e.id === id)).filter((e): e is SearchEntry => Boolean(e));
  }
  const words = q.split(" ");
  const ranked: { entry: SearchEntry; score: number; order: number }[] = [];
  index.forEach((entry, order) => {
    const title = fold(entry.title);
    const rest = fold(`${entry.sub ?? ""} ${entry.keywords ?? ""}`);
    const titleWords = title.split(" ");
    let score = 0;
    for (const w of words) {
      if (titleWords.some((t) => t.startsWith(w))) score += 6;
      else if (title.includes(w)) score += 3;
      else if (rest.split(" ").some((t) => t.startsWith(w))) score += 2;
      else if (rest.includes(w)) score += 1;
      else return;
    }
    if (title.startsWith(q)) score += 10;
    ranked.push({ entry, score, order });
  });
  return ranked
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, limit)
    .map((r) => r.entry);
}
