import { aloneRate, fee, packageRate } from "./fees";

/**
 * The scope builder's arithmetic.
 *
 * A visitor ticks the documents they are thinking about. This adds up the
 * published stand-alone fees, and shows what the same list comes to beside
 * each published package that covers part of it. It is addition on the fee
 * register, nothing more: it never says which documents someone needs and
 * the result is not a quote.
 */

export const SCOPE_CHOICES = [
  "will",
  "poa",
  "healthcare-poa",
  "living-will",
  "trust",
  "deed",
  "lady-bird-deed",
  "deed-into-trust",
] as const;

export type ScopeChoice = (typeof SCOPE_CHOICES)[number];

/** Which choices each published package takes the place of. */
const PACKAGES: { id: string; covers: readonly ScopeChoice[]; needs: number; requires?: ScopeChoice }[] = [
  { id: "estate-plan", covers: ["will", "poa", "healthcare-poa", "living-will"], needs: 2, requires: "will" },
  { id: "living-will-package", covers: ["healthcare-poa", "living-will"], needs: 2 },
  // A trust package comes with a pour-over will, so a will is not added again.
  { id: "trust-package", covers: ["trust", "will"], needs: 1, requires: "trust" },
];

export interface ScopeLine {
  id: ScopeChoice;
  name: string;
  low: number;
  high: number;
  recording: boolean;
}

export interface ScopeTotal {
  low: number;
  high: number;
  /** True when a county recording charge is added on top. */
  recording: boolean;
}

export interface PackageOption extends ScopeTotal {
  id: string;
  name: string;
  /** The package's own figure. */
  amount: number;
  covered: string[];
  /** Chosen items the package does not include, at their add-on rate. */
  extra: ScopeLine[];
}

export interface Scope {
  lines: ScopeLine[];
  alone: ScopeTotal;
  packages: PackageOption[];
}

function line(id: ScopeChoice, rate: readonly [number, number]): ScopeLine {
  const item = fee(id);
  return { id, name: item.name, low: rate[0], high: rate[1], recording: item.plus === "recording" };
}

function total(lines: ScopeLine[], base = 0): ScopeTotal {
  return {
    low: base + lines.reduce((s, l) => s + l.low, 0),
    high: base + lines.reduce((s, l) => s + l.high, 0),
    recording: lines.some((l) => l.recording),
  };
}

export function buildScope(chosen: readonly ScopeChoice[]): Scope {
  const picked = SCOPE_CHOICES.filter((c) => chosen.includes(c));
  const lines = picked.map((id) => line(id, aloneRate(id) ?? [0, 0]));

  const packages: PackageOption[] = [];
  for (const pkg of PACKAGES) {
    const covered = picked.filter((c) => pkg.covers.includes(c));
    if (covered.length < pkg.needs) continue;
    if (pkg.requires && !picked.includes(pkg.requires)) continue;
    // A smaller package is not offered when a larger one already applies.
    if (pkg.id === "living-will-package" && picked.includes("will")) continue;
    const item = fee(pkg.id);
    if (typeof item.amount !== "number") continue;
    const extra = picked.filter((c) => !pkg.covers.includes(c)).map((id) => line(id, packageRate(id) ?? [0, 0]));
    packages.push({
      id: pkg.id,
      name: item.name,
      amount: item.amount,
      covered: covered.map((c) => fee(c).name),
      extra,
      ...total(extra, item.amount),
    });
  }

  return { lines, alone: total(lines), packages };
}
