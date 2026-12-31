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
  /** True when the figure is the lowest the work costs: "From $895". */
  from?: boolean;
  /** What follows the figure, e.g. "+ recording". */
  plus?: "recording" | "client costs";
  per?: "hour";
  /** The figure when this is added to a package instead of bought alone. */
  withPackage?: number;
  /** The one kind of package the add-on figure belongs to. Left out, it applies to any package. */
  addOnTo?: "trusts";
  /** The figure when bought on its own, where the listed one is the package rate: one figure, or a low and a high one. */
  standAlone?: number | readonly [number, number];
  /** Documents or work the fee covers. */
  includes?: readonly string[];
  featured?: boolean;
}

export const FEE_GROUPS: Record<FeeGroup, { title: string; blurb: string }> = {
  plans: { title: "Estate planning packages", blurb: "A will with the documents that work beside it." },
  trusts: { title: "Trust packages", blurb: "A revocable living trust with its supporting documents." },
  documents: { title: "Single documents", blurb: "One document, prepared and signed with an attorney." },
  property: { title: "Deeds, title and closings", blurb: "Recording charges are paid to the county and are separate." },
  time: { title: "Hourly work", blurb: "For the rare matter that is not a flat fee." },
};

export const FEE_GROUP_ORDER: readonly FeeGroup[] = ["plans", "trusts", "documents", "property", "time"];

const WILL = "Last will and testament";
const POA = "Durable power of attorney";
const SURROGATE = "Healthcare surrogate designation";
const LIVING_WILL = "Living will";
const HIPAA = "HIPAA authorization";
const SIGNING = "Signing appointment with witnesses and a notary";

const CORE_DOCUMENTS = [WILL, POA, SURROGATE, LIVING_WILL, HIPAA] as const;

export const FEES: readonly Fee[] = [
  // Estate planning packages
  { id: "will-package", group: "plans", name: "Will package", line: "One person", amount: 750, includes: [WILL, POA, SIGNING] },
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
    includes: ["Living will and advance directives", SURROGATE, HIPAA, POA, SIGNING],
  },

  // Trust packages
  {
    id: "trust-package",
    group: "trusts",
    name: "Trust package",
    line: "One person",
    amount: 2000,
    featured: true,
    includes: ["Revocable living trust", "Pour-over will", POA, SURROGATE, LIVING_WILL, HIPAA, SIGNING],
  },
  { id: "trust-package-beneficiary", group: "trusts", name: "Trust package with beneficiary trusts", line: "One person", amount: 2500 },
  { id: "trust-package-joint", group: "trusts", name: "Trust package, couple, joint trust", line: "Two people, one trust", amount: 2250 },
  { id: "trust-package-separate", group: "trusts", name: "Trust package, couple, separate trusts", line: "Two people, two trusts", amount: 2700 },

  // Single documents
  { id: "will", group: "documents", name: "Last will and testament", line: "The will alone", amount: 595 },
  { id: "trust", group: "documents", name: "Revocable living trust", line: "One person, the trust alone", amount: 1750 },
  { id: "trust-joint", group: "documents", name: "Revocable living trust, joint", line: "Two people, the trust alone", amount: 2000 },
  { id: "poa", group: "documents", name: "Power of attorney", line: "Financial authority: general, special or durable", amount: 395, withPackage: 225 },
  { id: "healthcare-poa", group: "documents", name: "Healthcare power of attorney", line: "Medical decisions", amount: 395, withPackage: 225 },
  { id: "living-will", group: "documents", name: "Living will and advance directives", line: "Care instructions", amount: 295, withPackage: 225 },

  // Deeds, title and closings
  {
    id: "deed",
    group: "property",
    name: "Deed",
    line: "Quitclaim, general warranty, special warranty or gift deed",
    amount: 325,
    plus: "recording",
    standAlone: 395,
  },
  {
    id: "lady-bird-deed",
    group: "property",
    name: "Lady Bird deed",
    line: "Enhanced life estate deed",
    amount: 350,
    plus: "recording",
    // On its own the fee is a range, as on the firm's published price list.
    standAlone: [400, 495],
  },
  {
    id: "deed-into-trust",
    group: "property",
    name: "Deed into trust",
    line: "Moves a property into your trust",
    amount: [400, 495],
    plus: "recording",
    withPackage: 275,
    addOnTo: "trusts",
  },
  { id: "title-search", group: "property", name: "Title search", line: "A search of the public record", amount: 175, plus: "client costs" },
  { id: "closing", group: "property", name: "Residential closing", line: "Attorney representation for the buyer or the seller of a home", amount: 895, from: true },
  { id: "contract-review", group: "property", name: "Purchase contract review", line: "A review of the contract before you sign", amount: null },
  { id: "commercial", group: "property", name: "Commercial property transaction", line: "Contract review, due diligence and closing", amount: null },

  // Hourly
  { id: "hourly", group: "time", name: "Hourly rate", line: "Only for matters that are not flat-fee", amount: 275, per: "hour" },
];

/**
 * The packages as the fees page shows them: the main figure with what it holds,
 * the other figures for the same package, and an add-on that has a package rate.
 * Every package fee appears here once, so none can go missing from the page.
 */
export interface FeePackage {
  id: string;
  variants: readonly string[];
  addOn?: string;
}

export const FEE_PACKAGES: readonly FeePackage[] = [
  { id: "will-package", variants: ["will-package-couple"] },
  { id: "estate-plan", variants: ["estate-plan-couple"] },
  { id: "living-will-package", variants: [] },
  { id: "trust-package", variants: ["trust-package-beneficiary", "trust-package-joint", "trust-package-separate"], addOn: "deed-into-trust" },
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

/** One figure or a low and a high one, as a low and a high one. */
function bounds(amount: number | readonly [number, number]): readonly [number, number] {
  return typeof amount === "number" ? [amount, amount] : amount;
}

/** The bare figure: "$1,500", "$400–$495", or "Quote" when unsettled. */
export function figure(f: Fee | string): string {
  const item = resolve(f);
  if (item.amount === null) return "Quote";
  if (typeof item.amount === "number") return money(item.amount) + (item.per ? "/hr" : "");
  return `${money(item.amount[0])}–${money(item.amount[1])}`;
}

/** The figure with what surrounds it: "$325 + recording", "From $895". */
export function price(f: Fee | string): string {
  const item = resolve(f);
  if (item.amount === null) return "Ask for a written quote";
  return (item.from ? "From " : "") + figure(item) + (item.plus ? ` + ${item.plus}` : "");
}

/** The second line under a price, when there is a package or stand-alone rate. */
export function priceNote(f: Fee | string): string | null {
  const item = resolve(f);
  const plus = item.plus ? ` + ${item.plus}` : "";
  if (item.withPackage !== undefined) {
    return item.addOnTo === "trusts" ? `${money(item.withPackage)}${plus} with a trust package` : `${money(item.withPackage)} when added to a package`;
  }
  if (item.standAlone !== undefined) return `${span(...bounds(item.standAlone))}${plus} on its own`;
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

/** The lowest figure in a group, for "from" lines: null when nothing in it is settled. */
export function lowestIn(group: FeeGroup): number | null {
  const figures = feesIn(group)
    .map((f) => lowest(f))
    .filter((n): n is number => n !== null);
  return figures.length ? Math.min(...figures) : null;
}

/** What an item costs bought on its own. */
export function aloneRate(f: Fee | string): readonly [number, number] | null {
  const item = resolve(f);
  if (item.amount === null) return null;
  return bounds(item.standAlone ?? item.amount);
}

/** What an item costs when it is added to a package: the named one, or any package when none is named. */
export function packageRate(f: Fee | string, packageId?: string): readonly [number, number] | null {
  const item = resolve(f);
  if (item.amount === null) return null;
  const applies = item.addOnTo === undefined || (packageId !== undefined && fee(packageId).group === item.addOnTo);
  if (item.withPackage !== undefined && applies) return [item.withPackage, item.withPackage];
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
