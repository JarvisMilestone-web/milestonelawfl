import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileCheck2, HandHeart, KeyRound, ShieldCheck } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import Photo from "@/components/Photo";
import { JsonLd, PageHero, RowFact } from "@/components/ui";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "The Milestone Complete",
  description:
    "Closing on a home is a good moment to check your estate plan. The Milestone Complete pairs a closing at Milestone Title with an estate plan from the law firm: two separate companies, engaged separately, by your choice.",
};

export default function MilestoneCompletePage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Milestone Complete", "Your choice"]}
          title={
            <>
              Two scopes. <em>Your choice.</em>
            </>
          }
          lede="Closing on a home decides whose name is on the deed. An estate plan decides what happens to it next. The Complete lines the two up, through two separate companies that you engage separately."
        />

        <div className="container-site grid gap-6 pb-6 lg:grid-cols-2 lg:gap-8">
          <section className="panel panel-pad" aria-labelledby="scope-law">
            <p className="eyebrow">01 · The law firm</p>
            <h2 id="scope-law" className="title-lg mt-3">
              Legal representation
            </h2>
            <p className="mt-3 leading-relaxed text-ink-500">
              A contract, a deed, estate documents or a plan to fund a trust, under a written scope at the firm&apos;s
              published fees.
            </p>
            <Link href="/schedule/" className="btn-gold mt-7">
              Talk with a lawyer
              <ArrowRight size={17} aria-hidden />
            </Link>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="scope-title">
            <p className="eyebrow">02 · {SITE.titleCompany}</p>
            <h2 id="scope-title" className="title-lg mt-3">
              Title and settlement
            </h2>
            <p className="lede mt-3 !text-[1rem]">
              Title search, title insurance, escrow, closing and recording, handled by the title company on its own
              site.
            </p>
            <a href={`${SITE.titleSite}/milestone-complete`} rel="noopener" className="btn-gold-outline mt-7">
              Visit Title separately
              <ArrowUpRight size={17} aria-hidden />
            </a>
          </section>
        </div>

        <div className="container-site pb-16 lg:pb-24">
          <p className="notice-teal">
            <strong className="font-semibold">Want both?</strong> Separate engagements and your permission come first.
            Nothing is shared between the two companies without it, every part is optional, and you may choose any
            title company.
          </p>
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="how">
        <div className="container-site grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="eyebrow">How it fits together</p>
            <h2 id="how" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Close it. Protect it. <em>Pass it on.</em>
            </h2>
            <div className="mt-6">
              <RowFact icon={KeyRound} title="The closing" sub={`Provided by ${SITE.titleCompany}: search, escrow, settlement and recording`} />
              <RowFact icon={ShieldCheck} title="The plan" sub="Engaged with the law firm: wills, trusts, powers of attorney and deeds" />
              <RowFact icon={FileCheck2} title="The deed and the plan agree" sub="How you take title is checked against what your documents say" />
              <RowFact icon={HandHeart} title="Help for your trustee" sub="TrusteeClear access for the person your trust puts in charge" />
            </div>
          </div>

          <div className="panel panel-pad self-start">
            <p className="eyebrow">The law firm&apos;s published fees</p>
            <h3 className="title-lg mt-3">The planning side</h3>
            <div className="mt-4">
              <FeeList ids={["estate-plan", "estate-plan-couple", "trust-package", "trust-package-joint", "lady-bird-deed", "deed-into-trust"]} />
            </div>
            <p className="mt-5 text-sm leading-relaxed text-ink-500">
              These are the same figures as on the{" "}
              <Link href="/pricing/" className="link-quiet">
                Fees page
              </Link>
              . Title premiums and settlement fees are set and published by the title company.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-ivory-200/70 py-16 sm:py-20 lg:py-24" aria-labelledby="trusteeclear">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="overflow-hidden rounded-4xl shadow-card">
            <Photo
              name="family-8"
              alt="Grandparents, parents and a child together at home"
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="eyebrow">Aftercare</p>
            <h2 id="trusteeclear" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              A trust needs <em>a prepared trustee.</em>
            </h2>
            <div className="prose-site mt-6">
              <p>
                The hardest day in the life of a trust is the day someone has to run it. TrusteeClear is a Florida
                successor-trustee platform with plain-language duties, checklists and timelines for that person.
              </p>
              <p>
                A trust-based Complete includes TrusteeClear access for your trustee and successor trustee at no
                additional charge. TrusteeClear is a technology platform and does not give legal advice; ask the firm
                for the current terms in writing.
              </p>
            </div>
            <a href="https://trusteeclear.com" rel="noopener noreferrer" target="_blank" className="btn-ghost mt-7">
              See TrusteeClear
              <ArrowUpRight size={17} aria-hidden />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          </div>
        </div>
      </section>

      <section className="page-warm py-14" aria-label="How the two companies relate">
        <div className="container-site max-w-4xl text-[0.97rem] leading-relaxed text-ink-500">
          <p>
            {SITE.name} and {SITE.titleCompany} are separate companies. Each is responsible only for its own services.
            Legal services are never automatic: they are engaged directly with the law firm under a written scope, at
            fees the firm sets, only if you choose. Title and settlement services are provided by {SITE.titleCompany}.
            Florida&apos;s title insurance premium is set by the state and cannot be discounted.
          </p>
        </div>
      </section>

      <CTABanner title="Start with the plan." subtitle="A free 20-minute call with an attorney. Mention the Complete and bring your closing date if you have one." />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "The Milestone Complete",
          provider: { "@id": `${SITE_URL}/#firm` },
          description:
            "An estate plan from the law firm paired with a closing at Milestone Title, Co., a separate company. Each part is engaged separately and is optional.",
          areaServed: "South Florida",
          url: `${SITE_URL}/milestone-complete/`,
        }}
      />
    </>
  );
}
