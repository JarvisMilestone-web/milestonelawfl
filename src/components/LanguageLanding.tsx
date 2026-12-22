import Link from "next/link";
import { Cormorant_Garamond } from "next/font/google";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, House, Landmark, MapPin, Phone } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Photo from "@/components/Photo";
import { Eyebrow } from "@/components/ui";
import { fee, figure } from "@/lib/fees";
import { LANDING, isReviewed } from "@/lib/language-pages";
import type { PageLanguage } from "@/lib/language-pages";
import { SITE } from "@/lib/site";

/**
 * The firm's summary page in Russian or Ukrainian.
 *
 * The site's display typeface has no Cyrillic letters, so these pages bring
 * their own serif for headings; everything else is the site's usual design.
 * Fees are read from the fee register, so a figure can never differ from the
 * English pages.
 */

// Declared as the site's own serif variable: inside these pages every heading picks it up.
const cyrillicSerif = Cormorant_Garamond({
  weight: ["500", "600"],
  style: ["normal", "italic"],
  subsets: ["cyrillic", "latin"],
  variable: "--font-serif",
  display: "swap",
});

const SERVICE_ICON: LucideIcon[] = [BookOpen, Landmark, House];

export default function LanguageLanding({ lang }: { lang: PageLanguage }) {
  const copy = LANDING[lang];
  const draft = !isReviewed(lang);

  return (
    // lining-nums: this serif's default numerals dip below the line, which makes a price harder to read.
    <div lang={lang} className={`page-warm lining-nums ${cyrillicSerif.variable}`}>
      {draft && (
        <div className="border-b border-amber-800/20 bg-amber-100 text-amber-800" role="note">
          <div className="container-site py-3.5 text-[0.97rem]">
            <strong className="font-semibold">{copy.draft.title}.</strong> {copy.draft.body}
            <span lang="en" className="mt-1 block text-[0.9rem] opacity-80">
              Draft {copy.english} translation. Not yet reviewed by the firm, not linked from the site and closed to search engines.
            </span>
          </div>
        </div>
      )}

      <section className="container-site grid gap-8 pb-12 pt-12 sm:pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-12 lg:pt-20">
        <div>
          <Eyebrow parts={[...copy.eyebrow]} className="rise" />
          <h1 className="rise mt-5 font-serif text-[2.9rem] font-semibold leading-[1.02] tracking-[-0.01em] text-navy-900 sm:text-[3.8rem] lg:text-[4.6rem]" style={{ ["--d" as string]: "60ms" }}>
            {copy.headline[0]}
            <br />
            <em className="italic text-gold-700">{copy.headline[1]}</em>
          </h1>
          <p className="lede rise mt-6 max-w-xl" style={{ ["--d" as string]: "120ms" }}>
            {copy.lede}
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3" style={{ ["--d" as string]: "180ms" }}>
            <Link href={`/schedule/?lang=${lang}`} className="btn-gold !px-8 !py-4 !text-[1.05rem]">
              {copy.book}
              <CalendarDays size={19} aria-hidden />
            </Link>
            <Link href="/pricing/" className="btn-ghost !px-8 !py-4 !text-[1.05rem]">
              {copy.feesButton}
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
        <div className="rise overflow-hidden rounded-4xl shadow-card" style={{ ["--d" as string]: "140ms" }}>
          <Photo name="family-8" alt="" sizes="(min-width: 1024px) 34rem, 100vw" className="aspect-[4/3] h-full w-full object-cover" />
        </div>
      </section>

      <div className="container-site pb-16 lg:pb-24">
        <div className="notice-teal">
          <p className="font-semibold">{copy.language.title}</p>
          <p className="mt-1">{copy.language.body}</p>
        </div>

        <h2 className="title-lg mt-12">{copy.services.title}</h2>
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          {copy.services.items.map((item, i) => {
            const Icon = SERVICE_ICON[i];
            return (
              <Link key={item.href} href={item.href} className="panel group block p-7 no-underline transition-shadow hover:shadow-lg">
                <span aria-hidden className="tile">
                  <Icon size={22} strokeWidth={1.6} />
                </span>
                <span className="mt-5 block font-serif text-[1.75rem] font-semibold leading-tight text-navy-900">{item.title}</span>
                <span className="mt-3 block leading-relaxed text-ink-700">{item.body}</span>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[0.95rem] font-semibold text-gold-700">
                  {copy.services.inEnglish}
                  <ArrowUpRight size={15} aria-hidden className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-2 lg:gap-6">
          <section className="panel panel-pad" aria-labelledby={`fees-${lang}`}>
            <h2 id={`fees-${lang}`} className="title-lg">
              {copy.fees.title}
            </h2>
            <p className="mt-3 text-ink-700">{copy.fees.intro}</p>
            <ul className="mt-4">
              {copy.fees.rows.map((row) => {
                const f = fee(row.id);
                return (
                  <li key={row.id} className="flex items-baseline justify-between gap-5 border-t border-navy-900/10 py-4 first:border-t-0">
                    <span className="min-w-0">
                      <span className="row-title">{row.name}</span>
                      <span className="row-sub">{row.line}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-serif text-[1.7rem] font-semibold leading-none text-navy-900">{figure(f)}</span>
                      {f.plus === "recording" && <span className="mt-1 block text-[0.85rem] text-ink-500">+ {copy.fees.recording}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
            <Link href="/pricing/" className="link-quiet mt-5 inline-flex items-center gap-1.5">
              {copy.fees.all}
              <span className="font-normal text-ink-500">· {copy.services.inEnglish}</span>
              <ArrowUpRight size={15} aria-hidden />
            </Link>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby={`steps-${lang}`}>
            <h2 id={`steps-${lang}`} className="title-lg">
              {copy.steps.title}
            </h2>
            <ol className="mt-5 space-y-5">
              {copy.steps.items.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <span aria-hidden className="font-serif text-[1.9rem] font-semibold leading-none text-gold-300">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[1.1rem] font-semibold">{step.title}</span>
                    <span className="mt-1 block text-white/75">{step.body}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href={`/schedule/?lang=${lang}`} className="btn-gold mt-8">
              {copy.book}
              <CalendarDays size={18} aria-hidden />
            </Link>
          </section>
        </div>

        <p className="notice-amber mt-6">{copy.deadline}</p>

        <section className="panel panel-pad mt-6" aria-labelledby={`contact-${lang}`}>
          <h2 id={`contact-${lang}`} className="title-lg">
            {copy.contact.title}
          </h2>
          <div className="mt-5 grid gap-6 lg:grid-cols-3">
            <p>
              <span className="row-sub">{copy.contact.broward}</span>
              <a href={`tel:${SITE.phones.broward.tel}`} className="mt-1 flex items-center gap-2.5 font-serif text-[2rem] font-semibold leading-none text-navy-900 no-underline hover:text-gold-700">
                <Phone size={19} aria-hidden className="text-gold-700" />
                {SITE.phones.broward.display}
              </a>
            </p>
            <p>
              <span className="row-sub">{copy.contact.miamiDade}</span>
              <a href={`tel:${SITE.phones.miamiDade.tel}`} className="mt-1 flex items-center gap-2.5 font-serif text-[2rem] font-semibold leading-none text-navy-900 no-underline hover:text-gold-700">
                <Phone size={19} aria-hidden className="text-gold-700" />
                {SITE.phones.miamiDade.display}
              </a>
            </p>
            <p className="text-ink-700">
              <span className="flex items-start gap-2.5">
                <MapPin size={18} aria-hidden className="mt-1 shrink-0 text-gold-700" />
                <span lang="en">
                  {SITE.street}
                  <br />
                  {SITE.city}, {SITE.region} {SITE.postal}
                </span>
              </span>
              <span className="mt-2 block text-[0.95rem] text-ink-500">{copy.contact.hours}</span>
              <Link href="/contact/" className="link-quiet mt-2 inline-flex items-center gap-1.5 text-[0.95rem]">
                {copy.contact.directions}
                <ArrowUpRight size={14} aria-hidden />
              </Link>
            </p>
          </div>
        </section>

        <p className="mt-8 text-[0.95rem] leading-relaxed text-ink-500">{copy.englishNote}</p>
        <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-500">{copy.disclaimer}</p>
      </div>
    </div>
  );
}
