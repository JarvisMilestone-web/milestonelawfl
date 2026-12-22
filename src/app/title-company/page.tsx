import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Calculator, FileSearch, Globe, KeyRound, Landmark, Map, PhoneCall, ScrollText, ShieldCheck } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import Photo from "@/components/Photo";
import { JsonLd, PageHero, RowFact, RowLink } from "@/components/ui";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Milestone Title, a separate company",
  description:
    "Milestone Title, Co. provides title searches, title insurance, escrow and closings in South Florida. It is a separate company from the law firm, founded by the firm's attorneys in 2002, with its own website and tools.",
};

export default function TitleCompanyPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Milestone Title", "A separate company"]}
          title={
            <>
              Title and closing, <em>next door.</em>
            </>
          }
          lede={`${SITE.titleCompany} searches the title, insures it, holds escrow and conducts the closing. It was founded by the firm's attorneys in 2002 and runs on its own website. You may choose any title company.`}
        />

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="title-does">
            <h2 id="title-does" className="title-lg">
              What the title company does
            </h2>
            <div className="mt-4">
              <RowFact icon={FileSearch} title="Title search and examination" sub="Ownership history, liens and judgments in the public record" />
              <RowFact icon={ShieldCheck} title="Title insurance" sub="Owner's and lender's policies, underwritten by Old Republic National Title Insurance Company" />
              <RowFact icon={KeyRound} title="Closings and settlement" sub="Residential and commercial, cash or financed" />
              <RowFact icon={Landmark} title="Escrow" sub="Funds held and paid out under the contract" />
              <RowFact icon={ScrollText} title="Recording" sub="Deeds and mortgages filed with the county" />
              <RowFact icon={Globe} title="Remote online notarization" sub="Sign from another city or country" />
            </div>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="title-tools">
            <p className="eyebrow">On MilestoneTitleFL.com</p>
            <h2 id="title-tools" className="title-lg mt-3">
              Open a Title tool
            </h2>
            <p className="lede mt-3 !text-[1rem]">
              These open on the title company&apos;s own site. Nothing from this site is sent with you.
            </p>
            <div className="mt-4">
              <RowLink href={`${SITE.titleSite}/closing-cost-calculator`} icon={Calculator} title="Closing cost calculator" sub="Florida premiums, tax on the deed and fees" external />
              <RowLink href={`${SITE.titleSite}/seller-net-sheet`} icon={ScrollText} title="Seller net sheet" sub="What a sale leaves after costs" external />
              <RowLink href={`${SITE.titleSite}/records`} icon={Map} title="Florida records navigator" sub="Official record sources for all 67 counties" external />
              <RowLink href={`${SITE.titleSite}/order-title`} icon={KeyRound} title="Order title" sub="Start a file with the title company" external />
            </div>
            <a href={SITE.titleSite} rel="noopener" className="btn-gold mt-7">
              Visit MilestoneTitleFL.com
              <ArrowUpRight size={17} aria-hidden />
            </a>
          </section>
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20" aria-labelledby="wire">
        <div className="container-site grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <div>
            <p className="eyebrow">Wire safety</p>
            <h2 id="wire" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Wire instructions never change <em>by email.</em>
            </h2>
            <p className="lede mt-6">
              Before you send closing funds, call the office on a number you already trust and confirm every digit by
              voice. An email that changes wire instructions is a warning sign, whoever it appears to come from.
            </p>
            <a href={`tel:${SITE.phones.broward.tel}`} className="btn-ghost mt-7">
              <PhoneCall size={17} aria-hidden />
              {SITE.phones.broward.display}
            </a>
          </div>

          <div className="space-y-6 self-start">
            <div className="overflow-hidden rounded-4xl shadow-card">
              <Photo
                name="family-8"
                alt="Multigenerational family at home in South Florida"
                sizes="(min-width: 1024px) 34rem, 100vw"
                className="aspect-[4/3] h-full w-full object-cover"
              />
            </div>
            <div className="panel panel-pad">
            <h3 className="title-lg">When a closing needs legal work</h3>
            <div className="prose-site mt-4">
              <p>
                A title company does not represent the buyer or the seller. If a file needs legal work, that work is
                never automatic. You may engage this firm under its own written agreement and fees, or any attorney you
                choose.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/real-estate-law/" className="btn-navy">
                Real estate law
                <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href="/milestone-complete/" className="link-quiet">
                The Milestone Complete
              </Link>
            </div>
            </div>
          </div>
        </div>
      </section>

      <CTABanner title="A legal question about a closing?" subtitle="A free 20-minute call with an attorney at the law firm. For a deadline, call the office instead." />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Milestone Title, a separate company",
          url: `${SITE_URL}/title-company/`,
          about: { "@type": "Organization", name: SITE.titleCompany, url: SITE.titleSite },
        }}
      />
    </>
  );
}
