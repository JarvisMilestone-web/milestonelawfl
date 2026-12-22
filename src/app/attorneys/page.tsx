import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Languages, Scale } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import { JsonLd, PageHero, RowFact } from "@/components/ui";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Attorneys",
  description:
    "Meet the attorneys and staff of Muroff, Milestone & Milestone in Hallandale Beach: Neil Alan Milestone and Jan Muroff Milestone, members of The Florida Bar, serving South Florida since 1980.",
};

const attorneys = [
  {
    initials: "NM",
    name: "Neil Alan Milestone, Esq.",
    title: "Partner",
    bar: "Florida Bar No. 309966",
    focus: "Real estate law, probate, trusts and real property",
    facts: ["Licensed in Florida since 1980", "Florida State University College of Law"],
    bio: "Neil has worked with South Florida families on estate plans, probate and real estate transactions for more than four decades.",
  },
  {
    initials: "JM",
    name: "Jan Muroff Milestone, Esq.",
    title: "Partner",
    bar: "Florida Bar No. 309958",
    focus: "Estate planning and real estate",
    facts: ["More than 40 years in practice"],
    bio: "Jan has advised generations of South Florida families on estate planning and real estate, with a personal approach to each matter.",
  },
];

const staff = [
  {
    initials: "TT",
    name: "Tetyana Tyshchenko",
    role: "Legal secretary and paralegal",
    note: "Speaks Russian and Ukrainian. Also office manager at Milestone Title, a separate company.",
  },
  {
    initials: "EM",
    name: "Eric Milestone",
    role: "Director of marketing and client acquisition",
    note: "Makes sure families can find the firm and reach a person quickly.",
  },
];

export default function AttorneysPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Attorneys", `Since ${SITE.since}`]}
          title={
            <>
              Know who will <em>answer.</em>
            </>
          }
          lede="Two attorneys, a small staff and one office in Hallandale Beach. Every plan is reviewed and signed with a licensed Florida attorney."
        />

        <div className="container-site grid gap-6 pb-10 lg:grid-cols-2 lg:gap-8">
          {attorneys.map((a) => (
            <article key={a.initials} className="panel panel-pad" aria-labelledby={`att-${a.initials}`}>
              <div className="flex items-start gap-5">
                <span aria-hidden className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-full bg-gold-100 font-serif text-[1.7rem] text-navy-900">
                  {a.initials}
                </span>
                <div className="min-w-0">
                  <p className="eyebrow">{a.title}</p>
                  <h2 id={`att-${a.initials}`} className="mt-1.5 font-serif text-[2rem] leading-tight text-navy-900">
                    {a.name}
                  </h2>
                  <p className="mt-2">
                    <span className="badge-teal">{a.bar}</span>
                  </p>
                </div>
              </div>
              <p className="mt-6 text-[1.05rem] font-semibold text-navy-900">{a.focus}</p>
              <p className="mt-3 leading-relaxed text-ink-500">{a.bio}</p>
              <ul className="mt-5 space-y-1.5 text-[0.97rem] text-ink-700">
                {a.facts.map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.6rem] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                    {f}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="staff">
            <h2 id="staff" className="title-lg">
              The people beside them
            </h2>
            <ul className="mt-4">
              {staff.map((s) => (
                <li key={s.initials} className="row items-start">
                  <span aria-hidden className="tile !h-14 !w-14 !rounded-full font-serif text-[1.25rem] text-navy-900">
                    {s.initials}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{s.name}</span>
                    <span className="row-sub">{s.role}</span>
                    <span className="row-sub">{s.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="language">
            <p className="eyebrow">Language support</p>
            <h2 id="language" className="title-lg mt-3">
              Help in your language. Advice from an attorney.
            </h2>
            <div className="mt-4">
              <RowFact icon={Languages} title="English, Spanish, Russian and Ukrainian" sub="Ask when you book and we confirm who is available for your call" />
              <RowFact icon={Scale} title="Legal advice comes from the attorneys" sub="Staff help with conversation and documents, not with legal judgment" />
            </div>
            <Link href="/schedule/" className="btn-gold mt-7">
              Book a free call
              <ArrowRight size={17} aria-hidden />
            </Link>
          </section>
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20" aria-labelledby="name">
        <div className="container-site max-w-4xl">
          <p className="eyebrow">The name on the door</p>
          <h2 id="name" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
            Melvin I. Muroff, <em>founding partner.</em>
          </h2>
          <p className="lede mt-6">
            The firm carries the Muroff name in honor of Melvin I. Muroff, who practiced general law in South Florida for
            73 years. His view that sound legal counsel should be within a family&apos;s reach still guides the office.
          </p>
        </div>
      </section>

      <CTABanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": attorneys.map((a) => ({
            "@type": "Person",
            name: a.name.replace(", Esq.", ""),
            jobTitle: "Attorney",
            worksFor: { "@id": `${SITE_URL}/#firm` },
            knowsAbout: a.focus,
            url: `${SITE_URL}/attorneys/`,
          })),
        }}
      />
    </>
  );
}
