import type { Metadata } from "next";
import { Banknote, FileSignature, Landmark } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import FeePackages from "@/components/FeePackages";
import ScopeBuilder from "@/components/ScopeBuilder";
import ScopeCompare from "@/components/ScopeCompare";
import { Eyebrow, JsonLd, PageHero, RowFact } from "@/components/ui";
import { FEE_GROUPS, FEES, feesIn, lowest, money } from "@/lib/fees";
import type { FeeGroup } from "@/lib/fees";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Fees",
  description:
    "Published flat fees for wills, trusts, powers of attorney, medical directives, deeds, title searches and closings at Muroff, Milestone & Milestone. See what each package includes, then add up your own list.",
};

/** The groups listed one fee to a line, under the packages. */
const LISTED: readonly FeeGroup[] = ["documents", "property", "time"];

const count = (...groups: FeeGroup[]) => groups.reduce((n, g) => n + feesIn(g).length, 0);

const JUMPS = [
  { href: "#packages", label: "Packages", n: count("plans", "trusts") },
  { href: "#fees-documents", label: "Single documents", n: count("documents") },
  { href: "#fees-property", label: FEE_GROUPS.property.title, n: count("property") },
  { href: "#fees-time", label: FEE_GROUPS.time.title, n: count("time") },
  { href: "#builder", label: "Add up your own list", n: null },
];

export default function PricingPage() {
  const hourly = lowest("hourly");
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Fees", "Published flat fees"]}
          title={
            <>
              Every document and service, <em>with its fee.</em>
            </>
          }
          lede="Flat fees for wills, trusts, powers of attorney, medical directives, deeds, title searches and closings. Your own fee is set out in writing before any work begins."
        >
          <nav aria-label="On this page" className="rise mt-9 flex flex-wrap gap-3" style={{ ["--d" as string]: "180ms" }}>
            {JUMPS.map((j) => (
              <a key={j.href} href={j.href} className="chip">
                {j.label}
                {j.n !== null && (
                  <span className="font-normal text-ink-500">
                    {j.n}
                    <span className="sr-only">{j.n === 1 ? " fee" : " fees"}</span>
                  </span>
                )}
              </a>
            ))}
          </nav>
        </PageHero>

        <section id="packages" className="container-site scroll-mt-28 pb-16 pt-6 lg:pb-24" aria-labelledby="packages-title">
          <Eyebrow parts={["Packages", "What each one holds"]} />
          <h2 id="packages-title" className="display mt-5 !text-[clamp(2.3rem,4.4vw,3.8rem)]">
            The documents that <em>work together.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Every package comes with a consultation with an attorney, the documents listed and a signing appointment with
            witnesses and a notary.
          </p>
          <div className="mt-10">
            <FeePackages />
          </div>
        </section>
      </div>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="single-title">
        <div className="container-site">
          <Eyebrow parts={["Single documents and other work"]} />
          <h2 id="single-title" className="display mt-5 !text-[clamp(2.3rem,4.4vw,3.8rem)]">
            One document, <em>or one piece of work.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            Each is offered on its own. Where a different figure applies with a package, it is shown under the fee. Each
            figure on this website is read from this list, so a price cannot differ from one page to the next.
          </p>

          <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-8">
            {LISTED.map((group) => (
              <section
                key={group}
                id={`fees-${group}`}
                className={`panel panel-pad scroll-mt-32 ${group === "time" ? "lg:col-span-2" : ""}`}
                aria-labelledby={`group-${group}`}
              >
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

      <section className="page-warm py-16 sm:py-20 lg:py-24" aria-labelledby="compare-title">
        <div className="container-site">
          <Eyebrow parts={["Compare the scope", "Examples for one person"]} />
          <h2 id="compare-title" className="display mt-5 !text-[clamp(2.3rem,4.4vw,3.8rem)]">
            A will on its own, <em>or a will plan.</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">See what each fee covers before you compare the two numbers.</p>
          <div className="mt-10">
            <ScopeCompare />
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
          <div>
            <div className="panel panel-pad">
              <RowFact icon={FileSignature} title="Your fee is written down before work begins" sub="The scope and the flat fee are set out in a written agreement" />
              <RowFact icon={Landmark} title="Outside charges are separate" sub="County recording, state tax on deeds and similar costs are paid to others" />
              <RowFact icon={Banknote} title="Hourly work is the exception" sub="Used only for the rare matter that is not a flat fee, and agreed first" />
            </div>
            <p id="fee-disclosure" className="mt-6 scroll-mt-32 text-[0.97rem] leading-relaxed text-ink-500">
              <strong className="font-semibold text-navy-900">Fee disclosure.</strong> Fees listed are general flat-fee
              guidelines for standard estate planning services. Final fees are quoted at the time of consultation based on
              the client&apos;s goals, family circumstances, property ownership, document needs and the complexity of the
              matter. The firm does not provide estate tax planning.
              {hourly !== null && (
                <> Matters requiring services beyond the agreed flat-fee scope may be billed at {money(hourly)} per hour or quoted separately in writing.</>
              )}
            </p>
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
