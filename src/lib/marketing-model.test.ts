import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXAMPLE, FIELDS, dollars, model, oneDecimal, percent, shown, tidy } from "./marketing-model";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "./routes";

describe("the marketing model: the sum", () => {
  it("works the example through, step by step", () => {
    const r = model(EXAMPLE);
    expect(r.inquiries).toBeCloseTo(30, 9);
    expect(r.bookings).toBeCloseTo(18, 9);
    expect(r.held).toBeCloseTo(13.5, 9);
    expect(r.retained).toBeCloseTo(5.4, 9);
    expect(r.afterMedia).toBeCloseTo(3360, 6);
    expect(r.acquisitionCost).toBeCloseTo(277.78, 2);
    expect(r.breakEvenInquiryCost).toBeCloseTo(162, 9);
  });

  it("shows the example the way the page prints it", () => {
    const r = model(EXAMPLE);
    expect(dollars(r.afterMedia)).toBe("$3,360");
    expect(dollars(r.acquisitionCost as number)).toBe("$278");
    expect(dollars(r.breakEvenInquiryCost, true)).toBe("$162.00");
    expect([r.inquiries, r.bookings, r.held, r.retained].map(oneDecimal)).toEqual(["30.0", "18.0", "13.5", "5.4"]);
    expect(percent(0.75)).toBe("75%");
  });

  it("breaks even exactly when an inquiry costs the break-even figure", () => {
    const r = model(EXAMPLE);
    // The example's break-even is 162, which the slider can be set to within a step; work it directly.
    const at = model({ ...EXAMPLE, costPerInquiry: 160 });
    const over = model({ ...EXAMPLE, costPerInquiry: 165 });
    expect(r.breakEvenInquiryCost).toBeGreaterThan(160);
    expect(r.breakEvenInquiryCost).toBeLessThan(165);
    expect(at.afterMedia).toBeGreaterThan(0);
    expect(over.afterMedia).toBeLessThan(0);
    expect(dollars(over.afterMedia)).toMatch(/^\u2212\$/);
  });

  it("makes the acquisition cost and the contribution agree about profit", () => {
    for (const media of [500, 1500, 4000]) {
      for (const costPerInquiry of [25, 50, 200]) {
        const inputs = { ...EXAMPLE, media, costPerInquiry };
        const r = model(inputs);
        const perMatter = (r.acquisitionCost as number) < inputs.contribution;
        expect(r.afterMedia > 0, `${media}/${costPerInquiry}`).toBe(perMatter);
      }
    }
  });

  it("never divides by nothing", () => {
    const none = model({ ...EXAMPLE, retainRate: 0 });
    expect(none.retained).toBe(0);
    expect(none.acquisitionCost).toBeNull();
    expect(none.afterMedia).toBe(-1500);
    const nothingSpent = model({ ...EXAMPLE, media: 0 });
    expect(nothingSpent).toMatchObject({ inquiries: 0, retained: 0, afterMedia: 0, acquisitionCost: null });
    for (const v of Object.values(model({ ...EXAMPLE, costPerInquiry: 0 }))) expect(v === null || Number.isFinite(v)).toBe(true);
  });

  it("holds every input inside its range", () => {
    const wild = tidy({ media: -5, costPerInquiry: Number.NaN, bookRate: 7, attendRate: -1, retainRate: Number.POSITIVE_INFINITY, contribution: 1e9 });
    expect(wild).toEqual({ media: 0, costPerInquiry: 10, bookRate: 1, attendRate: 0, retainRate: 0, contribution: 4000 });
    for (const spec of FIELDS) {
      expect(EXAMPLE[spec.id], spec.id).toBeGreaterThanOrEqual(spec.min);
      expect(EXAMPLE[spec.id], spec.id).toBeLessThanOrEqual(spec.max);
      // The example sits on a slider step, so "Restore example" lands exactly.
      expect(Math.abs(Math.round((EXAMPLE[spec.id] - spec.min) / spec.step) - (EXAMPLE[spec.id] - spec.min) / spec.step), spec.id).toBeLessThan(1e-9);
    }
  });

  it("labels each slider's value in its own unit", () => {
    expect(FIELDS.map((f) => shown(f, EXAMPLE[f.id]))).toEqual(["$1,500", "$50", "60%", "75%", "40%", "$900"]);
  });
});

describe("the marketing model: where it lives", () => {
  it("is a private page: out of the sitemap, closed to search engines, and not on the public list", () => {
    expect(PRIVATE_ROUTES).toContain("/desk/model/");
    expect(PUBLIC_ROUTES.some((r) => r.path.startsWith("/desk/"))).toBe(false);
    expect(readFileSync("src/app/desk/model/page.tsx", "utf8")).toContain("robots: { index: false, follow: false }");
  });

  it("keeps nothing and sends nothing", () => {
    const source = readFileSync("src/app/desk/model/MarketingModel.tsx", "utf8");
    expect(source).not.toMatch(/\bfetch\(|localStorage|sessionStorage|\/api\//);
    expect(source).toContain("Nothing here is saved or sent.");
  });
});
