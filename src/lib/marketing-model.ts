/**
 * The firm's marketing model: a planning sum, not a forecast.
 *
 * It answers one question for the people who run the firm: at a given monthly
 * spend, what would a retained matter cost, and what is left after the spend?
 * Every figure is an assumption the person using it sets. Nothing here reads
 * the firm's real numbers, and nothing is saved or sent.
 *
 * The sum, in order:
 *   qualified inquiries = spend / cost per qualified inquiry
 *   bookings            = inquiries x share who book a meeting
 *   meetings held       = bookings x share who attend
 *   retained matters    = meetings held x share who retain the firm
 *   after media         = retained matters x contribution per matter - spend
 *   acquisition cost    = spend / retained matters
 *   break-even inquiry  = contribution x book share x attend share x retain share
 *
 * "After media" is before rent, salaries and every other overhead, and it
 * ignores when fees are actually collected.
 */

export interface ModelInputs {
  /** Monthly media spend, in dollars. */
  media: number;
  /** What one qualified inquiry costs, in dollars. */
  costPerInquiry: number;
  /** Shares, from 0 to 1. */
  bookRate: number;
  attendRate: number;
  retainRate: number;
  /** What one retained matter contributes before overhead, in dollars. */
  contribution: number;
}

export type ModelField = keyof ModelInputs;

export const EXAMPLE: ModelInputs = { media: 1500, costPerInquiry: 50, bookRate: 0.6, attendRate: 0.75, retainRate: 0.4, contribution: 900 };

export interface FieldSpec {
  id: ModelField;
  label: string;
  min: number;
  max: number;
  step: number;
  kind: "dollars" | "share";
}

export const FIELDS: readonly FieldSpec[] = [
  { id: "media", label: "Media spend", min: 0, max: 6000, step: 100, kind: "dollars" },
  { id: "costPerInquiry", label: "Cost per qualified inquiry", min: 10, max: 250, step: 5, kind: "dollars" },
  { id: "bookRate", label: "Book a meeting", min: 0, max: 1, step: 0.05, kind: "share" },
  { id: "attendRate", label: "Attend the meeting", min: 0, max: 1, step: 0.05, kind: "share" },
  { id: "retainRate", label: "Retain the firm", min: 0, max: 1, step: 0.05, kind: "share" },
  { id: "contribution", label: "Contribution per matter", min: 100, max: 4000, step: 50, kind: "dollars" },
];

export interface ModelResult {
  inquiries: number;
  bookings: number;
  held: number;
  retained: number;
  /** Contribution from retained matters, less the media spend. Before overhead. */
  afterMedia: number;
  /** Media spend per retained matter; null when nothing is retained. */
  acquisitionCost: number | null;
  /** The most an inquiry can cost before the spend stops paying for itself. */
  breakEvenInquiryCost: number;
}

const clamp = (value: number, spec: FieldSpec): number => {
  const n = Number.isFinite(value) ? value : spec.min;
  return Math.min(spec.max, Math.max(spec.min, n));
};

/** Inputs held inside their ranges, so a stray value can never produce a nonsense result. */
export function tidy(inputs: ModelInputs): ModelInputs {
  const out = { ...inputs };
  for (const spec of FIELDS) out[spec.id] = clamp(inputs[spec.id], spec);
  return out;
}

export function model(raw: ModelInputs): ModelResult {
  const i = tidy(raw);
  const inquiries = i.costPerInquiry > 0 ? i.media / i.costPerInquiry : 0;
  const bookings = inquiries * i.bookRate;
  const held = bookings * i.attendRate;
  const retained = held * i.retainRate;
  return {
    inquiries,
    bookings,
    held,
    retained,
    afterMedia: retained * i.contribution - i.media,
    acquisitionCost: retained > 0 ? i.media / retained : null,
    breakEvenInquiryCost: i.contribution * i.bookRate * i.attendRate * i.retainRate,
  };
}

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Dollars, with a true minus sign in front when negative. */
export function dollars(n: number, withCents = false): string {
  const body = (withCents ? cents : whole).format(Math.abs(n));
  return `${n < 0 ? "\u2212" : ""}$${body}`;
}

export const percent = (share: number): string => `${Math.round(share * 100)}%`;
export const oneDecimal = (n: number): string => n.toFixed(1);

/** How a field's value reads beside its slider. */
export const shown = (spec: FieldSpec, value: number): string => (spec.kind === "share" ? percent(value) : dollars(value));
