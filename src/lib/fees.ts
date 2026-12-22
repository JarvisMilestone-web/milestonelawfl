/**
 * The fee register: every price the site shows, written once.
 *
 * Pages, the scope builder, the search box and llms.txt all read from here, so
 * a figure can never differ from one page to the next. A test fails the build
 * if a dollar amount is typed into a page instead of coming from this file.
 *
 * Figures are the firm's published flat fees. An item whose price has not been
 * settled carries amount null: the site then says "Ask for a written quote"
 * and never shows a guess.
 */

export type FeeGroup = "plans" | "trusts" | "documents" | "property" | "time";

export interface Fee {
  id: string;
  group: FeeGroup;
  name: string;
  /** One line a visitor can repeat back: who it is for or what it is. */
  line?: string;
  /** A single figure, a low and high figure, or null for quote-only. */
  amount: number | readonly [number, number] | null;
  /** What follows the figure, e.g. "+ recording". */
  plus?: "recording" | "client costs";
  per?: "hour";
  /** The figure when this is added to a package instead of bought alone. */
  withPackage?: number;
  /** The figure when bought on its own, where the listed one is the package rate. */
  standAlone?: number;
  /** Documents or work the fee covers. */
  includes?: readonly string[];
  featured?: boolean;
}

export const FEE_GROUPS: Record<FeeGroup, { title: string; blurb: string }> = {
  plans: { title: "Estate planning packages", blurb: "A will with the documents that work beside it." },
  trusts: { title: "Trust packages", blurb: "A revocable living trust with its supporting documents." },
  documents: { title: "Single documents", blurb: "One document, prepared and signed with an attorney." },
  property: { title: "Real estate and deeds", blurb: "Recording charges are paid to the county and are separate." },
  time: { title: "Hourly work", blurb: "For the rare matter that is not a flat fee." },
};

export const FEE_GROUP_ORDER: readonly FeeGroup[] = ["plans", "trusts", "documents", "property", "time"];

const CORE_DOCUMENTS = [
  "Last will and testament",
  "Durable power of attorney",
  "Healthcare surrogate designation",
  "Living will",
  "HIPAA authorization",
] as const;

const SIGNING = "Signing appointment with witnesses and a notary";

export const FEES: readonly Fee[] = [
  // Estate planning packages
  { id: "will-package", group: "plans", name: "Will package", line: "One person", amount: 750 },
  { id: "will-package-couple", group: "plans", name: "Will package, couple", line: "Separate wills for two people", amount: 1100 },
  {
    id: "estate-plan",
    group: "plans",
    name: "Full estate plan",
    line: "One person",
    amount: 1500,
    featured: true,
    includes: [...CORE_DOCUMENTS, SIGNING],
  },
  { id: "estate-plan-couple", group: "plans", name: "Full estate plan, couple", line: "Two people", amount: 2000 },
  {
    id: "living-will-package",
    group: "plans",
    name: "Living will package",
    line: "Medical directives",
    amount: 450,
  },

  // Trust packages
  { id: "trust-package", group: "trusts", name: "Trust package", line: "One person", amount: 2000, featured: true },
  { id: "trust-package-beneficiary", group: "trusts", name: "Trust package with beneficiary trusts", line: "One person", amount: 2500 },
  { id: "trust-package-joint", group: "trusts", name: "Trust package, couple, joint trust", line: "Two people, one trust", amount: 2250 },
  { id: "trust-package-separate", group: "trusts", name: "Trust package, couple, separate trusts", line: "Two people, two trusts", amount: 2700 },

  // Single documents
  { id: "will", group: "documents", name: "Last will and testament", line: "The will alone", amount: 595 },
  { id: "trust", group: "documents", name: "Revocable living trust", line: "One person, the trust alone", amount: 1750 },
  { id: "trust-joint", group: "documents", name: "Revocable living trust, joint", line: "Two people, the trust alone", amount: 2000 },
  { id: "poa", group: "documents", name: "Durable power of attorney", line: "Financial authority", amount: 395, withPackage: 225 },
  { id: "healthcare-poa", group: "documents", name: "Healthcare power of attorney", line: "Medical decisions", amount: 395, withPackage: 225 },
  { id: "living-will", group: "documents", name: "Living will and advance directives", line: "Care instructions", amount: 295, withPackage: 225 },

  // Real estate and deeds
  { id: "deed", group: "property", name: "Deed", line: "Quitclaim, warranty or gift deed", amount: 325, plus: "recording", standAlone: 395 },
  { id: "lady-bird-deed", group: "property", name: "Lady Bird deed", line: "Enhanced life estate deed", amount: 350, plus: "recording", standAlone: 395 },
  { id: "deed-into-trust", group: "property", name: "Deed into trust", line: "Moves a property into your trust", amount: [400, 495], plus: "recording" },
  { id: "title-search", group: "property", name: "Title search", line: "A search of the public record", amount: 175, plus: "client costs" },

  // Hourly
  { id: "hourly", group: "time", name: "Hourly rate", line: "Only for matters that are not flat-fee", amount: 275, per: "hour" },
];

export function money(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function fee(id: string): Fee {
  const found = FEES.find((f) => f.id === id);
  if (!found) throw new Error(`No fee named ${id} in the register`);
  return found;
}

function resolve(f: Fee | string): Fee {
  return typeof f === "string" ? fee(f) : f;
}

/** The bare figure: "$1,500", "$400–$495", or "Quote" when unsettled. */
export function figure(f: Fee | string): string {
  const item = resolve(f);
  if (item.amount === null) return "Quote";
  if (typeof item.amount === "number") return money(item.amount) + (item.per ? "/hr" : "");
  return `${money(item.amount[0])}–${money(item.amount[1])}`;
}

/** The figure with what is added to it: "$325 + recording". */
export function price(f: Fee | string): string {
  const item = resolve(f);
  if (item.amount === null) return "Ask for a written quote";
  return figure(item) + (item.plus ? ` + ${item.plus}` : "");
}

/** The second line under a price, when there is a package or stand-alone rate. */
export function priceNote(f: Fee | string): string | null {
  const item = resolve(f);
  if (item.withPackage !== undefined) return `${money(item.withPackage)} when added to a package`;
  if (item.standAlone !== undefined) return `${money(item.standAlone)}${item.plus ? ` + ${item.plus}` : ""} on its own`;
  return null;
}

export function feesIn(group: FeeGroup): Fee[] {
  return FEES.filter((f) => f.group === group);
}

/** The lowest dollar figure of an item, for "from" lines and totals. */
export function lowest(f: Fee | string): number | null {
  const item = resolve(f);
  if (item.amount === null) return null;
  return typeof item.amount === "number" ? item.amount : item.amount[0];
}

/** What an item costs bought on its own. */
export function aloneRate(f: Fee | string): readonly [number, number] | null {
  const item = resolve(f);
  if (item.amount === null) return null;
  if (item.standAlone !== undefined) return [item.standAlone, item.standAlone];
  return typeof item.amount === "number" ? [item.amount, item.amount] : item.amount;
}

/** What an item costs when it is added to a package. */
export function packageRate(f: Fee | string): readonly [number, number] | null {
  const item = resolve(f);
  if (item.amount === null) return null;
  if (item.withPackage !== undefined) return [item.withPackage, item.withPackage];
  return typeof item.amount === "number" ? [item.amount, item.amount] : item.amount;
}

/** "$1,680" or "$2,150–$2,245" for a low and high total. */
export function span(low: number, high: number): string {
  return low === high ? money(low) : `${money(low)}–${money(high)}`;
}

/** The Realtor legal plan: a monthly subscription for real estate professionals, kept apart from client fees. */
export const REALTOR_PLAN = { basic: 0, premium: 99 } as const;

/** "Free" or "$99 a month". */
export function monthly(amount: number): string {
  return amount === 0 ? "Free" : money(amount) + " a month";
}
