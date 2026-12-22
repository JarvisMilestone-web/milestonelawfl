import type { Metadata } from "next";
import { ArrowRight, CalendarClock, FileSearch, GraduationCap, Handshake, Newspaper, PhoneCall, Receipt, Stamp } from "lucide-react";
import Link from "next/link";
import CTABanner from "@/components/CTABanner";
import { JsonLd, PageHero, RowFact } from "@/components/ui";
import { monthly, REALTOR_PLAN } from "@/lib/fees";
import { LANGUAGES_SENTENCE, SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Realtor legal plan",
  description:
    "A legal service plan for South Florida real estate professionals: contract review within 24 hours, an attorney line for quick questions, seminars and flat-fee closings for your clients.",
};

export default function RealtorPlanPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["For real estate professionals", "Realtor legal plan"]}
          title={
            <>
              An attorney <em>on your side of the deal.</em>
            </>
          }
          lede="A legal service plan for agents and brokers in Broward, Miami-Dade and Palm Beach counties: quick answers on contracts for you, and flat fees your buyers and sellers can see before they engage."
        />

        <div className="container-site grid gap-6 pb-6 lg:grid-cols-2 lg:gap-8">
          <section className="panel panel-pad" aria-labelledby="plan-basic">
            <p className="eyebrow">Basic partner</p>
            <h2 id="plan-basic" className="mt-3 font-serif text-[3rem] leading-none text-navy-900">
              {monthly(REALTOR_PLAN.basic)}
            </h2>
            <p className="mt-2 text-ink-500">No monthly fee</p>
            <div className="mt-4">
              <RowFact icon={CalendarClock} title="Priority scheduling" sub="Your clients' matters are placed on the calendar first" />
              <RowFact icon={Receipt} title="Flat-fee transactions" sub="Published fees, so buyers and sellers see the cost up front" />
              <RowFact icon={Stamp} title="Co-branded materials" sub="Plain-language handouts carrying your name" />
            </div>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="plan-premium">
            <p className="eyebrow">Premium partner</p>
            <h2 id="plan-premium" className="mt-3 font-serif text-[3rem] leading-none">
              {monthly(REALTOR_PLAN.premium)}
            </h2>
            <p className="mt-2 text-white/70">Everything in Basic, plus</p>
            <div className="mt-4">
              <RowFact icon={PhoneCall} title="A dedicated attorney line" sub="Quick questions answered by a lawyer" />
              <RowFact icon={Newspaper} title="Monthly legal updates" sub="What changed and what it means for your listings" />
              <RowFact icon={CalendarClock} title="First-call priority" sub="Your call is returned ahead of the queue" />
            </div>
          </section>
        </div>

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="plan-also">
            <h2 id="plan-also" className="title-lg">
              Also part of the plan
            </h2>
            <div className="mt-4">
              <RowFact icon={FileSearch} title="Contract review within 24 hours" sub="Review and redline turnaround on your contracts" />
              <RowFact icon={GraduationCap} title="Legal seminars" sub="Complimentary sessions, eligible for continuing-education credit" />
              <RowFact icon={Handshake} title={LANGUAGES_SENTENCE} sub="For clients who are more comfortable in their own language" />
            </div>
            <Link href="/contact/" className="btn-gold mt-7">
              Ask about the plan
              <ArrowRight size={17} aria-hidden />
            </Link>
            <p className="mt-5 text-ink-500">
              Or call{" "}
              <a href={`tel:${SITE.phones.broward.tel}`} className="link-quiet">
                {SITE.phones.broward.display}
              </a>{" "}
              to arrange an orientation meeting.
            </p>
          </section>

          <section className="self-start" aria-label="How the plan works">
            <p className="notice-teal">
              <strong className="font-semibold">Your client always chooses.</strong> Buyers and sellers decide for
              themselves whether to hire this firm or any other, and which title company to use.
            </p>
            <p className="notice-amber mt-4">
              <strong className="font-semibold">Nothing is paid for a referral.</strong> The firm does not give
              commissions, fees or anything else of value for recommending its services.
            </p>
            <p className="mt-5 text-[0.97rem] leading-relaxed text-ink-500">
              Title searches, insurance and closings are provided by {SITE.titleCompany}, a separate company, on its
              own site. A subscription to this plan is an agreement between the firm and the subscribing professional
              for the services listed here.
            </p>
          </section>
        </div>
      </div>

      <CTABanner title="A contract question today?" subtitle="If a signature or a response is due soon, call the office. An online request cannot protect a deadline." />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Realtor legal plan",
          provider: { "@id": `${SITE_URL}/#firm` },
          audience: { "@type": "Audience", audienceType: "Real estate agents and brokers" },
          areaServed: ["Broward County", "Miami-Dade County", "Palm Beach County"],
          url: `${SITE_URL}/realtor-plan/`,
        }}
      />
    </>
  );
}
