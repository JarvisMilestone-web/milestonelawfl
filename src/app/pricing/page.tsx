import type { Metadata } from "next";
import { Banknote, FileSignature, Landmark } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import ScopeBuilder from "@/components/ScopeBuilder";
import ScopeCompare from "@/components/ScopeCompare";
import { Eyebrow, JsonLd, PageHero, RowFact } from "@/components/ui";
import { FEE_GROUP_ORDER, FEE_GROUPS, FEES, feesIn, lowest } from "@/lib/fees";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Fees",
  description:
    "Published flat fees for wills, trusts, deeds and estate planning packages at Muroff, Milestone & Milestone. Compare what each fee covers, then add up your own list.",
};

export default function PricingPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Fees", "Published flat fees"]}
          title={
            <>
              Compare the <em>scope first.</em>
            </>
          }
          lede="Examples for one person. Recording and other outside charges can be separate."
        />
        <div className="container-site pb-16 lg:pb-24">
          <ScopeCompare />
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="register">
        <div className="container-site">
          <Eyebrow parts={["The fee register"]} />
          <h2 id="register" className="display mt-5 !text-[clamp(2.3rem,4.4vw,3.8rem)]">
            Every published fee, <em>in one place.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Each figure on this website is read from this list, so a price cannot differ from one page to the next.
          </p>

          <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-8">
            {FEE_GROUP_ORDER.map((group) => (
              <section key={group} className={`panel panel-pad ${group === "time" ? "lg:col-span-2" : ""}`} aria-labelledby={`group-${group}`}>
                <h3 id={`group-${group}`} className="title-lg">
                  {FEE_GROUPS[group].title}
                </h3>
                <p className="mt-2 text-ink-500">{FEE_GROUPS[group].blurb}</p>
                <div className="mt-4">
                  <FeeList ids={feesIn(group).map((f) => f.id)} anchors />
                </div>
              </section>
            ))}
          </div>
        </div>
      </section>

      <section id="builder" className="scroll-mt-28 bg-ivory-200/70 py-16 sm:py-20 lg:py-24" aria-labelledby="builder-title">
        <div className="container-site">
          <Eyebrow parts={["Scope builder", "No names, nothing saved"]} />
          <h2 id="builder-title" className="display mt-5 !text-[clamp(2.3rem,4.4vw,3.8rem)]">
            Add up <em>your own list.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Tick the documents you are thinking about. See the published fees on their own and beside each package.
          </p>
          <div className="mt-10">
            <ScopeBuilder />
          </div>
        </div>
      </section>

      <section className="page-warm py-16 sm:py-20" aria-labelledby="how-fees-work">
        <div className="container-site grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <Eyebrow parts={["How fees work"]} />
            <h2 id="how-fees-work" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              No surprises <em>on the invoice.</em>
            </h2>
          </div>
          <div className="panel panel-pad">
            <RowFact icon={FileSignature} title="Your fee is written down before work begins" sub="The scope and the flat fee are set out in a written agreement" />
            <RowFact icon={Landmark} title="Outside charges are separate" sub="County recording, state tax on deeds and similar costs are paid to others" />
            <RowFact icon={Banknote} title="Hourly work is the exception" sub="Used only for the rare matter that is not a flat fee, and agreed first" />
          </div>
        </div>
      </section>

      <CTABanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "OfferCatalog",
          name: "Published legal fees",
          url: `${SITE_URL}/pricing/`,
          itemListElement: FEES.filter((f) => lowest(f) !== null).map((f) => ({
            "@type": "Offer",
            name: f.name,
            description: f.line,
            price: lowest(f),
            priceCurrency: "USD",
            url: `${SITE_URL}/pricing/#${f.id}`,
            seller: { "@id": `${SITE_URL}/#firm` },
          })),
        }}
      />
    </>
  );
}
