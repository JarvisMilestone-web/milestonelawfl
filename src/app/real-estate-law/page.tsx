import type { Metadata } from "next";
import { Building2, Calculator, FileSearch, House, KeyRound, Phone } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import Photo from "@/components/Photo";
import { JsonLd, PageHero, RowLink } from "@/components/ui";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Real estate law",
  description:
    "Florida real estate attorneys for purchases, sales, deeds and commercial property in Broward and Miami-Dade. Published deed fees. Call the office if a deadline is close.",
};

const deedTypes = [
  { name: "Quitclaim deed", body: "Passes whatever interest the signer holds, with no promise about the title." },
  { name: "Warranty deed", body: "Passes the property with the seller's promise that the title is good." },
  { name: "Lady Bird deed", body: "You keep control for life and name who receives the property afterwards." },
  { name: "Deed into trust", body: "Moves a property you own into your revocable living trust." },
];

export default function RealEstateLawPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Real estate law"]}
          title={
            <>
              A contract on <em>your desk?</em>
            </>
          }
          lede="Buying, selling or changing ownership in Florida starts with the right conversation."
        />

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel-navy panel-pad" aria-labelledby="urgent">
            <p className="eyebrow">Time sensitive</p>
            <h2 id="urgent" className="mt-3 font-serif text-[2.5rem] leading-[1.05] sm:text-[3.1rem]">
              Is a signature or response due soon?
            </h2>
            <p className="lede mt-5">
              Call the office now. An appointment request does not preserve your rights or extend a deadline.
            </p>
            <a href={`tel:${SITE.phones.broward.tel}`} className="btn-gold mt-8">
              {SITE.phones.broward.display}
              <Phone size={18} aria-hidden />
            </a>
            <p className="mt-8 text-white/75">
              {SITE.phones.miamiDade.area}{" "}
              <a href={`tel:${SITE.phones.miamiDade.tel}`} className="ml-2 text-white no-underline hover:text-gold-300">
                {SITE.phones.miamiDade.display}
              </a>
            </p>
          </section>

          <section className="panel panel-pad" aria-labelledby="discuss">
            <h2 id="discuss" className="title-lg">
              What would you like to discuss?
            </h2>
            <div className="mt-4">
              <RowLink href="/schedule/?topic=real-estate" icon={FileSearch} title="A purchase or sale" sub="Contract, representation or dispute" />
              <RowLink href="#deeds" icon={KeyRound} title="Change an owner" sub="Gift, transfer or deed questions" />
              <RowLink href="/new-home/" icon={House} title="Just bought a home?" sub="You got the keys. Now check the deed" />
              <RowLink href="/schedule/?topic=real-estate" icon={Building2} title="Commercial property" sub="Diligence or a closing question" />
              <RowLink
                href={`${SITE.titleSite}/closing-cost-calculator`}
                icon={Calculator}
                title="Estimate closing costs"
                sub="Open a separate Title tool without sharing details"
                external
              />
            </div>
          </section>
        </div>
      </div>

      <section id="deeds" className="scroll-mt-28 bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="deeds-title">
        <div className="container-site grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="eyebrow">Deeds and transfers</p>
            <h2 id="deeds-title" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Four deeds, <em>four different jobs.</em>
            </h2>
            <dl className="mt-6">
              {deedTypes.map((d) => (
                <div key={d.name} className="row items-start">
                  <div className="min-w-0 flex-1">
                    <dt className="row-title">{d.name}</dt>
                    <dd className="row-sub">{d.body}</dd>
                  </div>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-[0.97rem] leading-relaxed text-ink-500">
              Which deed suits a transfer depends on the property, the people and the plan behind it. Signing a deed and
              recording it are separate events; ask which record will confirm the change.
            </p>
          </div>

          <div className="panel panel-pad self-start">
            <p className="eyebrow">Published flat fees</p>
            <h3 className="title-lg mt-3">Deeds and closings</h3>
            <div className="mt-4">
              <FeeList ids={["deed", "lady-bird-deed", "deed-into-trust", "title-search", "closing", "contract-review", "commercial"]} />
            </div>
            <p className="mt-5 text-sm leading-relaxed text-ink-500">
              Recording charges and documentary stamp tax are paid to the county and the state and are separate from the
              firm&apos;s fee.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-ivory-200/70 py-16 sm:py-20 lg:py-24" aria-labelledby="who-does-what">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="overflow-hidden rounded-4xl shadow-card">
            <Photo
              name="family-6"
              alt="Family completing real estate closing with South Florida attorneys"
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="eyebrow">Two companies</p>
            <h2 id="who-does-what" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Who does <em>what.</em>
            </h2>
            <div className="prose-site mt-6">
              <p>
                <strong className="font-semibold text-navy-900">The law firm</strong> represents you: it reviews and
                negotiates a contract, prepares a deed and advises you on the transaction.
              </p>
              <p>
                <strong className="font-semibold text-navy-900">{SITE.titleCompany}</strong> is a separate company. It
                searches the title, issues title insurance, holds escrow and conducts the closing.
              </p>
              <p>You may use either one on its own, and you may choose any title company.</p>
            </div>
            <a href={SITE.titleSite} rel="noopener" className="btn-ghost mt-7">
              Visit Milestone Title separately
            </a>
          </div>
        </div>
      </section>

      <CTABanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Real estate law",
          provider: { "@id": `${SITE_URL}/#firm` },
          description: "Legal representation for Florida purchases, sales and commercial property, and preparation of quitclaim, warranty, Lady Bird and trust deeds.",
          areaServed: ["Broward County", "Miami-Dade County"],
          url: `${SITE_URL}/real-estate-law/`,
        }}
      />
    </>
  );
}
