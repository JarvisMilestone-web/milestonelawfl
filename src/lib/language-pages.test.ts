import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FEES } from "./fees";
import { LANDING, PAGE_LANGUAGES, isReviewed, languageHref } from "./language-pages";
import type { LandingCopy } from "./language-pages";
import { PRIVATE_ROUTES, PUBLIC_ROUTES, routesFor } from "./routes";
import { REVIEWED_PAGE_LANGUAGES } from "./scheduler/config";
import { SEARCH_INDEX } from "./search-index";
import { NAV } from "./site";

/** Every sentence a visitor would read, leaving out codes, addresses and ids. */
function sentences(copy: LandingCopy): string[] {
  const out: string[] = [];
  const walk = (value: unknown, key: string) => {
    if (typeof value === "string") {
      if (!["lang", "english", "href", "id"].includes(key)) out.push(value);
    } else if (Array.isArray(value)) value.forEach((v) => walk(v, key));
    else if (value && typeof value === "object") Object.entries(value).forEach(([k, v]) => walk(v, k));
  };
  walk(copy, "");
  return out;
}

const ru = LANDING.ru;
const uk = LANDING.uk;

describe("the Russian and Ukrainian pages: what they say", () => {
  it("say the same things in both languages, in the same order", () => {
    expect(PAGE_LANGUAGES).toEqual(["ru", "uk"]);
    expect(ru.services.items.map((i) => i.href)).toEqual(uk.services.items.map((i) => i.href));
    expect(ru.fees.rows.map((r) => r.id)).toEqual(uk.fees.rows.map((r) => r.id));
    expect(ru.steps.items.length).toBe(uk.steps.items.length);
    expect(sentences(ru).length).toBe(sentences(uk).length);
  });

  it("are written in their own alphabet, with no line left in English", () => {
    for (const copy of [ru, uk]) {
      for (const s of sentences(copy)) expect(s, `${copy.lang}: ${s}`).toMatch(/[\u0400-\u04FF]/);
    }
  });

  it("do not mix the two languages", () => {
    // Letters Russian has and Ukrainian does not, and the other way round.
    for (const s of sentences(uk)) expect(s, s).not.toMatch(/[ыэъё]/i);
    for (const s of sentences(ru)) expect(s, s).not.toMatch(/[іїєґ]/i);
  });

  it("quote fees only from the published register, and type no figure themselves", () => {
    const known = FEES.map((f) => f.id);
    for (const copy of [ru, uk]) {
      for (const row of copy.fees.rows) expect(known, `${copy.lang}: ${row.id}`).toContain(row.id);
      for (const s of sentences(copy)) expect(s, s).not.toMatch(/\$|USD|долл|долар/i);
    }
    expect(readFileSync("src/components/LanguageLanding.tsx", "utf8")).not.toMatch(/\$\s?\d/);
  });

  it("carry the promises the English site makes, and no others", () => {
    // The free call, its length, and that booking creates no engagement.
    expect(ru.lede).toContain("бесплатного 20-минутного звонка");
    expect(uk.lede).toContain("безкоштовного 20-хвилинного дзвінка");
    expect(sentences(ru).join(" ")).toContain("не создаёт отношений между адвокатом и клиентом");
    expect(sentences(uk).join(" ")).toContain("не створює відносин між адвокатом і клієнтом");
    // An online request cannot protect a deadline.
    expect(ru.deadline).toContain("не защищает срок");
    expect(uk.deadline).toContain("не захищає строк");
    // Nothing either page says promises an outcome.
    for (const s of [...sentences(ru), ...sentences(uk)]) {
      expect(s, s).not.toMatch(/гарант|лучш|найкращ|кращ|эксперт|експерт|специалист|спеціаліст|№\s?1/i);
    }
  });

  it("name the three languages spoken at the firm and promise no particular speaker", () => {
    expect(ru.language.title).toBe("В фирме говорят по-английски, по-русски и по-украински.");
    expect(uk.language.title).toBe("У фірмі розмовляють англійською, російською та українською.");
    expect(ru.language.body).toContain("подтвердим");
    expect(uk.language.body).toContain("підтвердимо");
    for (const s of [...sentences(ru), ...sentences(uk)]) expect(s, s).not.toMatch(/испан|іспан/i);
  });

  it("keep the English term beside a legal term that has no settled translation", () => {
    for (const copy of [ru, uk]) {
      const all = sentences(copy).join(" ");
      for (const term of ["(revocable living trust)", "(deed)", "(living will)", "(healthcare surrogate)"]) expect(all, `${copy.lang} ${term}`).toContain(term);
    }
  });

  it("send a visitor to book with their language already chosen", () => {
    const page = readFileSync("src/components/LanguageLanding.tsx", "utf8");
    expect(page.match(/href=\{`\/schedule\/\?lang=\$\{lang\}`\}/g)?.length).toBe(2);
  });
});

describe("the Russian and Ukrainian pages: drafts until the firm approves them", () => {
  it("are drafts today", () => {
    expect(REVIEWED_PAGE_LANGUAGES).toEqual(["en"]);
    for (const lang of PAGE_LANGUAGES) expect(isReviewed(lang)).toBe(false);
  });

  it("are out of the menus, the sitemap, the search box and the public page list while they are drafts", () => {
    for (const path of ["/ru/", "/uk/"]) {
      expect(PRIVATE_ROUTES, path).toContain(path);
      expect(PUBLIC_ROUTES.some((r) => r.path === path), path).toBe(false);
      expect(SEARCH_INDEX.some((e) => e.href === path), path).toBe(false);
      expect(JSON.stringify(NAV), path).not.toContain(`"${path}"`);
    }
    // The header's language names still lead to booking, as before.
    expect(languageHref("ru")).toBe("/schedule/?lang=ru");
    expect(languageHref("uk")).toBe("/schedule/?lang=uk");
  });

  it("say they are drafts, and are closed to search engines", () => {
    const page = readFileSync("src/components/LanguageLanding.tsx", "utf8");
    expect(page).toContain("{draft && (");
    expect(page).toContain("copy.draft.title");
    for (const file of ["src/app/ru/page.tsx", "src/app/uk/page.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("robots: { index: false, follow: false }");
    }
  });

  it("publish with one change: approving a language moves its page, and only its page", () => {
    const today = routesFor(["en"]);
    expect(today.privateRoutes).toEqual(expect.arrayContaining(["/ru/", "/uk/"]));

    const russianApproved = routesFor(["en", "ru"]);
    expect(russianApproved.publicRoutes.some((r) => r.path === "/ru/")).toBe(true);
    expect(russianApproved.privateRoutes).not.toContain("/ru/");
    expect(russianApproved.privateRoutes).toContain("/uk/");
    expect(russianApproved.publicRoutes.some((r) => r.path === "/uk/")).toBe(false);
    expect(languageHref("ru", ["en", "ru"])).toBe("/ru/");
    expect(languageHref("uk", ["en", "ru"])).toBe("/schedule/?lang=uk");

    const both = routesFor(["en", "ru", "uk"]);
    expect(both.privateRoutes).not.toContain("/uk/");
    // Every page is in exactly one list, whatever is approved.
    for (const set of [today, russianApproved, both]) {
      const all = [...set.publicRoutes.map((r) => r.path), ...set.privateRoutes];
      expect(new Set(all).size).toBe(all.length);
      expect(all.length).toBe(today.publicRoutes.length + today.privateRoutes.length);
    }
  });

  it("never sends English to a page of its own", () => {
    expect(languageHref("en", ["en", "ru", "uk"])).toBe("/schedule/?lang=en");
    expect(languageHref("es", ["en", "es"])).toBe("/schedule/?lang=es");
  });
});
