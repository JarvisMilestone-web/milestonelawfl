import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AGENDA_LIMIT, withItem, withoutItem } from "./agenda";
import { aloneRate, fee, FEE_GROUP_ORDER, FEE_PACKAGES, FEES, figure, lowestIn, packageRate, price, priceNote } from "./fees";
import { HOME_LAYERS, PLANNER_TOPICS } from "./planner";
import { QUESTIONS } from "./questions";
import { PRIVATE_ROUTES, PUBLIC_ROUTES } from "./routes";
import { buildScope } from "./scope";
import { search, SEARCH_DEFAULTS, SEARCH_INDEX } from "./search-index";
import { LANGUAGES, LANGUAGES_SENTENCE, NAV } from "./site";

/** Every page and component file under src, as [path, text]. */
function sources(dir: string, out: [string, string][] = []): [string, string][] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (/\.tsx$/.test(name)) out.push([full.replace(/\\/g, "/"), readFileSync(full, "utf8")]);
  }
  return out;
}

const pages = [...sources("src/app"), ...sources("src/components")];

describe("fee register", () => {
  it("names every fee once", () => {
    const ids = FEES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("formats a figure, a range and what is added to it", () => {
    expect(figure("estate-plan")).toBe("$1,500");
    expect(figure("deed-into-trust")).toBe("$400–$495");
    expect(figure("hourly")).toBe("$275/hr");
    expect(price("deed")).toBe("$325 + recording");
    expect(price("title-search")).toBe("$175 + client costs");
    expect(priceNote("poa")).toBe("$225 when added to a package");
    expect(priceNote("deed")).toBe("$395 + recording on its own");
    // On its own a Lady Bird deed is a range, as on the firm's published price list.
    expect(price("lady-bird-deed")).toBe("$350 + recording");
    expect(priceNote("lady-bird-deed")).toBe("$400–$495 + recording on its own");
    expect(priceNote("will")).toBeNull();
    // A figure that is the least the work costs says so; work without a flat fee is quoted.
    expect(price("closing")).toBe("From $895");
    expect(price("commercial")).toBe("Ask for a written quote");
    expect(lowestIn("documents")).toBe(295);
  });

  it("says a quote is needed when a figure is not settled, and never shows a guess", () => {
    const unsettled = { ...fee("will"), amount: null };
    expect(figure(unsettled)).toBe("Quote");
    expect(price(unsettled)).toBe("Ask for a written quote");
  });

  it("knows the stand-alone and the add-on rate of each item", () => {
    expect(aloneRate("deed")).toEqual([395, 395]);
    expect(packageRate("deed")).toEqual([325, 325]);
    expect(aloneRate("poa")).toEqual([395, 395]);
    expect(packageRate("poa")).toEqual([225, 225]);
    expect(aloneRate("deed-into-trust")).toEqual([400, 495]);
    // A stand-alone figure may itself be a range; the package figure stays a single one.
    expect(aloneRate("lady-bird-deed")).toEqual([400, 495]);
    expect(packageRate("lady-bird-deed")).toEqual([350, 350]);
    expect(packageRate("lady-bird-deed", "estate-plan")).toEqual([350, 350]);
  });

  it("gives a deed into the trust its lower figure only beside a trust package", () => {
    expect(priceNote("deed-into-trust")).toBe("$275 + recording with a trust package");
    expect(packageRate("deed-into-trust", "trust-package")).toEqual([275, 275]);
    expect(packageRate("deed-into-trust", "trust-package-joint")).toEqual([275, 275]);
    expect(packageRate("deed-into-trust", "estate-plan")).toEqual([400, 495]);
    expect(packageRate("deed-into-trust")).toEqual([400, 495]);
  });

  it("shows every package on the fees page once, with what it holds", () => {
    const shown = FEE_PACKAGES.flatMap((p) => [p.id, ...p.variants]).sort();
    const packages = FEES.filter((f) => f.group === "plans" || f.group === "trusts").map((f) => f.id).sort();
    expect(shown).toEqual(packages);
    for (const p of FEE_PACKAGES) {
      expect(fee(p.id).includes?.length ?? 0, p.id).toBeGreaterThanOrEqual(3);
      if (p.addOn) expect(fee(p.addOn).withPackage, p.id).toBeGreaterThan(0);
    }
  });

  it("leaves no kind of fee off the fees page", () => {
    const page = readFileSync("src/app/pricing/page.tsx", "utf8");
    const listed = Array.from(page.match(/const LISTED: readonly FeeGroup\[\] = \[([^\]]*)\]/)?.[1].matchAll(/"(\w+)"/g) ?? []).map((m) => m[1]);
    expect(page).toContain("<FeePackages />");
    expect(["plans", "trusts", ...listed].sort()).toEqual([...FEE_GROUP_ORDER].sort());
    // Each fee has a line a search result or another page can link to.
    expect(page).toContain("<FeeList ids={feesIn(group).map((f) => f.id)} anchors />");
  });

  it("puts a fee under its name on a phone, so a fee with a second line cannot squeeze the name", () => {
    const list = readFileSync("src/components/FeeList.tsx", "utf8");
    expect(list).toContain("flex-col !items-start !gap-2 sm:flex-row");
    expect(list).toContain('className="sm:shrink-0 sm:text-right"');
    expect(list).not.toMatch(/className="shrink-0 text-right"/);
  });

  it("is the only place a dollar figure is typed", () => {
    const typed = pages.filter(([, text]) => /\$\d/.test(text)).map(([file]) => file);
    expect(typed).toEqual([]);
  });
});

describe("scope builder", () => {
  it("adds up documents bought on their own", () => {
    const scope = buildScope(["will", "poa"]);
    expect(scope.lines.map((l) => l.id)).toEqual(["will", "poa"]);
    expect(scope.alone).toEqual({ low: 990, high: 990, recording: false });
  });

  it("sets the will package beside a will and a power of attorney, which is all it holds", () => {
    const scope = buildScope(["will", "poa"]);
    expect(scope.packages.map((p) => p.id)).toEqual(["will-package"]);
    expect(scope.packages[0]).toMatchObject({ amount: 750, low: 750, high: 750, extra: [] });
    // One more document and the will package no longer covers the list.
    expect(buildScope(["will", "poa", "living-will"]).packages.map((p) => p.id)).toEqual(["estate-plan"]);
  });

  it("shows the full estate plan beside a will with its companion documents", () => {
    const scope = buildScope(["will", "poa", "healthcare-poa", "living-will"]);
    expect(scope.alone.low).toBe(595 + 395 + 395 + 295);
    expect(scope.packages).toHaveLength(1);
    expect(scope.packages[0]).toMatchObject({ id: "estate-plan", amount: 1500, low: 1500, high: 1500, extra: [] });
  });

  it("adds an uncovered item to a package at its add-on rate, with recording noted", () => {
    const scope = buildScope(["will", "poa", "deed"]);
    const plan = scope.packages.find((p) => p.id === "estate-plan");
    expect(plan?.extra.map((e) => [e.id, e.low])).toEqual([["deed", 325]]);
    expect(plan).toMatchObject({ low: 1825, high: 1825, recording: true });
    // On their own the deed is charged at its stand-alone rate.
    expect(scope.alone).toEqual({ low: 595 + 395 + 395, high: 595 + 395 + 395, recording: true });
  });

  it("adds nothing to a trust package for the will and planning documents it comes with", () => {
    const scope = buildScope(["trust", "will", "poa", "healthcare-poa", "living-will"]);
    expect(scope.packages.map((p) => p.id)).toEqual(["trust-package"]);
    expect(scope.packages[0].covered).toEqual([
      "Last will and testament",
      "Power of attorney",
      "Healthcare power of attorney",
      "Living will and advance directives",
      "Revocable living trust",
    ]);
    expect(scope.packages[0]).toMatchObject({ amount: 2000, low: 2000, high: 2000, extra: [] });
  });

  it("adds a deed into the trust to a trust package at the package figure", () => {
    const scope = buildScope(["trust", "deed-into-trust"]);
    const trust = scope.packages.find((p) => p.id === "trust-package");
    expect(trust?.extra.map((e) => [e.id, e.low, e.high])).toEqual([["deed-into-trust", 275, 275]]);
    expect(trust).toMatchObject({ low: 2275, high: 2275, recording: true });
  });

  it("carries a price range through to the total", () => {
    const scope = buildScope(["deed-into-trust", "trust"]);
    expect(scope.alone).toEqual({ low: 1750 + 400, high: 1750 + 495, recording: true });
  });

  it("charges a Lady Bird deed its stand-alone range on its own, and its single figure beside a package", () => {
    expect(buildScope(["lady-bird-deed"]).alone).toEqual({ low: 400, high: 495, recording: true });
    const scope = buildScope(["will", "poa", "healthcare-poa", "lady-bird-deed"]);
    expect(scope.alone).toEqual({ low: 595 + 395 + 395 + 400, high: 595 + 395 + 395 + 495, recording: true });
    const plan = scope.packages.find((p) => p.id === "estate-plan");
    expect(plan?.extra.map((e) => [e.id, e.low, e.high])).toEqual([["lady-bird-deed", 350, 350]]);
    expect(plan).toMatchObject({ low: 1850, high: 1850, recording: true });
  });

  it("offers the medical package only when no will is chosen", () => {
    expect(buildScope(["healthcare-poa", "living-will"]).packages.map((p) => p.id)).toEqual(["living-will-package"]);
    expect(buildScope(["will", "healthcare-poa", "living-will"]).packages.map((p) => p.id)).toEqual(["estate-plan"]);
  });

  it("is empty when nothing is ticked", () => {
    expect(buildScope([])).toEqual({ lines: [], alone: { low: 0, high: 0, recording: false }, packages: [] });
  });
});

describe("my agenda", () => {
  const item = (n: number) => ({ id: `q${n}`, q: `Question ${n}`, from: "test" });

  it("keeps a question once and removes it by id", () => {
    const one = withItem([], item(1));
    expect(withItem(one, item(1))).toBe(one);
    expect(withoutItem(withItem(one, item(2)), "q1").map((i) => i.id)).toEqual(["q2"]);
  });

  it("stops at eight questions, which is plenty for a 20-minute call", () => {
    let list = [] as ReturnType<typeof item>[];
    for (let n = 1; n <= AGENDA_LIMIT + 3; n++) list = withItem(list, item(n));
    expect(list).toHaveLength(AGENDA_LIMIT);
  });

  it("offers prepared questions only, each with its own id", () => {
    const ids = [...PLANNER_TOPICS.flatMap((t) => [t.will.id, t.trust.id]), ...HOME_LAYERS.map((l) => l.id), ...QUESTIONS.map((x) => `q-${x.id}`)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(HOME_LAYERS.map((l) => l.n)).toEqual(["01", "02", "03", "04"]);
    // A prepared question is a question: it never tells the reader what to do.
    for (const text of [...PLANNER_TOPICS.flatMap((t) => [t.will.ask, t.trust.ask]), ...HOME_LAYERS.map((l) => l.question)]) expect(text.endsWith("?")).toBe(true);
  });
});

describe("site search", () => {
  it("offers the common starting points before anything is typed", () => {
    expect(search("").map((e) => e.id)).toEqual([...SEARCH_DEFAULTS]);
  });

  it("finds a page by a word in its title or by what a visitor would call it", () => {
    expect(search("trust")[0].id).toBe("trusts");
    expect(search("appointment")[0].id).toBe("book");
    // "How much" is answered by the question that quotes the figures, with the fees page beside it.
    expect(search("how much").slice(0, 3).map((e) => e.id)).toEqual(expect.arrayContaining(["q-cost", "fees"]));
  });

  it("finds a fee with its figure, and a question", () => {
    const lady = search("lady bird");
    expect(lady.some((e) => e.id === "fee-lady-bird-deed" && e.title.includes("$350"))).toBe(true);
    expect(lady.some((e) => e.id === "q-lady-bird")).toBe(true);
  });

  it("needs every word to match and ignores case and accents", () => {
    expect(search("WILL couple")[0].id).toBe("fee-will-package-couple");
    expect(search("zebra crossing")).toEqual([]);
  });

  it("has no two entries with the same id", () => {
    const ids = SEARCH_INDEX.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("pages and old addresses", () => {
  const folders = sources("src/app")
    .filter(([file]) => file.endsWith("/page.tsx"))
    .map(([file]) => file.replace("src/app", "").replace(/page\.tsx$/, ""))
    .sort();

  it("lists every page once, so the sitemap and llms.txt cannot miss one", () => {
    // Every page is either public or deliberately private; none is in both lists or in neither.
    expect([...PUBLIC_ROUTES.map((r) => r.path), ...PRIVATE_ROUTES].sort()).toEqual(folders);
    expect(PUBLIC_ROUTES.every((r) => r.title && r.about && r.priority > 0 && r.priority <= 1)).toBe(true);
  });

  it("sends the old site's addresses only to pages that exist", () => {
    const config = readFileSync("next.config.mjs", "utf8");
    const moved = Array.from(config.matchAll(/\["(\/[a-z-]+)", "(\/[a-z-/]*)"\]/g)).map((m) => ({ from: `${m[1]}/`, to: m[2] }));
    expect(moved.length).toBeGreaterThan(8);
    expect(moved.filter((m) => !folders.includes(m.to))).toEqual([]);
    // An old address must not also be a live page, or the page would be unreachable.
    expect(moved.filter((m) => folders.includes(m.from))).toEqual([]);
  });
});

describe("what the site says", () => {
  const internal = new Set(
    sources("src/app")
      .filter(([file]) => file.endsWith("/page.tsx"))
      .map(([file]) => file.replace("src/app", "").replace(/page\.tsx$/, "")),
  );

  it("links only to pages that exist", () => {
    const linked = new Set<string>();
    for (const [, text] of pages) for (const m of Array.from(text.matchAll(/href=\{?["`](\/[a-z0-9\-/]*)/g))) linked.add(m[1]);
    for (const group of NAV) {
      if (group.href) linked.add(group.href.split("#")[0]);
      for (const item of group.items ?? []) if (!item.external) linked.add(item.href.split("#")[0]);
    }
    for (const entry of SEARCH_INDEX) if (!entry.external) linked.add(entry.href.split("#")[0]);
    for (const q of QUESTIONS) linked.add(q.source.href.split("#")[0]);
    const missing = Array.from(linked).filter((href) => !href.startsWith("/api/") && !href.startsWith("/images/") && !internal.has(href));
    expect(missing).toEqual([]);
  });

  it("calls only booking endpoints that the server answers", () => {
    const route = readFileSync("src/app/api/schedule/[action]/route.ts", "utf8");
    const served = new Set(["availability", ...Array.from(route.matchAll(/^  (\w+): post\w+,$/gm)).map((m) => m[1])]);
    const called = new Set<string>();
    for (const [, text] of pages) {
      for (const m of Array.from(text.matchAll(/\/api\/schedule\/([a-z]+)\//g))) called.add(m[1]);
      for (const m of Array.from(text.matchAll(/\bcall\("([a-z]+)"/g))) called.add(m[1]);
    }
    expect(served.size).toBeGreaterThan(5);
    expect(Array.from(called).filter((action) => !served.has(action))).toEqual([]);
  });

  it("describes the first call the same way everywhere: twenty minutes", () => {
    const wrong = pages.filter(([, text]) => /30[- ]minute|thirty[- ]minute/i.test(text)).map(([file]) => file);
    expect(wrong).toEqual([]);
  });

  it("avoids words a lawyer's advertising may not use without support", () => {
    const banned = /\b(specialist|specializ\w+|expert|expertise|evenings?|weekends?)\b/i;
    const found = pages.filter(([, text]) => banned.test(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))).map(([file]) => file);
    expect(found).toEqual([]);
  });

  it("names the languages the firm's staff speak: English, Russian and Ukrainian", () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(["en", "ru", "uk"]);
    expect(LANGUAGES_SENTENCE).toBe("English, Russian and Ukrainian");
    const other = pages.filter(([, text]) => /spanish|español|four languages/i.test(text)).map(([file]) => file);
    expect(other).toEqual([]);
    expect(QUESTIONS.some((x) => /spanish/i.test(x.a))).toBe(false);
  });

  it("keeps the homepage slider as the owner set it: the same four pictures, order and timing", () => {
    const slider = readFileSync("src/components/HeroSlider.tsx", "utf8");
    const slides = Array.from(slider.matchAll(/src: "\/images\/opt\/([a-z0-9-]+)-1448\.webp"/g)).map((m) => m[1]);
    expect(slides).toEqual(["family-4", "family-jewish-consultation", "family-1", "family-7"]);
    // A new slide every 5.5 seconds, crossfading over 1.8 seconds, with indicators to choose one.
    expect(slider).toContain("}, 5500);");
    expect(slider).toContain("opacity 1800ms ease-in-out");
    expect(slider).toContain('aria-label={`Slide ${i + 1}`}');
    const home = readFileSync("src/app/page.tsx", "utf8");
    expect(home).toContain("<HeroSlider />");
    expect(home).toContain('name="family-jewish-consultation"');
  });

  it("shows each page the photograph it had before the redesign", () => {
    const photo = (file: string) => readFileSync(file, "utf8").match(/name="(family-[a-z0-9-]+)"/)?.[1];
    expect(photo("src/app/wills/page.tsx")).toBe("family-5");
    expect(photo("src/app/trusts/page.tsx")).toBe("family-2");
    expect(photo("src/app/real-estate-law/page.tsx")).toBe("family-6");
    expect(photo("src/app/milestone-complete/page.tsx")).toBe("family-1");
    expect(photo("src/app/title-company/page.tsx")).toBe("family-8");
  });
});
