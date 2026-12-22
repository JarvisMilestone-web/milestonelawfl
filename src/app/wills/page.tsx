import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileHeart, HeartPulse, ScrollText, ShieldCheck, Stethoscope, UserCheck } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import Photo from "@/components/Photo";
import { JsonLd, PageHero, RowFact } from "@/components/ui";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Wills and estate planning",
  description:
    "A Florida will with the documents that work beside it: power of attorney, healthcare surrogate, living will and HIPAA authorization. Published flat fees. Hallandale Beach.",
};

export default function WillsPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Estate planning", "Wills"]}
          title={
            <>
              A will that says <em>what you mean.</em>
            </>
          }
          lede="Name who receives what, who looks after your children and who carries it out. Then add the documents that speak for you while you are living."
        />

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="covers">
            <h2 id="covers" className="title-lg">
              What a full plan covers
            </h2>
            <div className="mt-4">
              <RowFact icon={ScrollText} title="Last will and testament" sub="Who inherits, who is guardian, who is personal representative" />
              <RowFact id="incapacity" icon={UserCheck} title="Durable power of attorney" sub="Someone you trust to handle money and legal matters" />
              <RowFact icon={Stethoscope} title="Healthcare surrogate" sub="Someone to make medical decisions if you cannot" />
              <RowFact icon={HeartPulse} title="Living will" sub="Your instructions for end-of-life care" />
              <RowFact icon={ShieldCheck} title="HIPAA authorization" sub="Lets the people you name speak with your doctors" />
            </div>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="will-fees">
            <p className="eyebrow">Published flat fees</p>
            <h2 id="will-fees" className="title-lg mt-3">
              What it costs
            </h2>
            <div className="mt-4">
              <FeeList ids={["will", "will-package", "will-package-couple", "estate-plan", "estate-plan-couple", "living-will-package", "poa", "healthcare-poa", "living-will"]} />
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href="/schedule/?topic=wills-trusts" className="btn-gold">
                Prepare my call
                <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href="/pricing/" className="link-quiet">
                Every published fee
              </Link>
            </div>
          </section>
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="signing">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="overflow-hidden rounded-4xl shadow-card">
            <Photo
              name="family-5"
              alt="A family sitting together on a sofa at home"
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="eyebrow">Signing day</p>
            <h2 id="signing" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Signed the way <em>Florida requires.</em>
            </h2>
            <div className="prose-site mt-6">
              <p>
                A Florida will is signed in front of two witnesses. A notarized affidavit, signed at the same sitting,
                lets a court accept the will later without calling those witnesses.
              </p>
              <p>
                We hold the signing at the {SITE.city} office and arrange the witnesses and the notary, so the formal
                steps are handled in one appointment.
              </p>
            </div>
            <p className="notice-teal mt-7 flex items-start gap-3">
              <FileHeart size={22} aria-hidden className="mt-0.5 shrink-0" />
              <span>Not sure whether you need a will, a trust or both? Bring that question to the first call. It is free.</span>
            </p>
          </div>
        </div>
      </section>

      <CTABanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Wills and estate planning",
          provider: { "@id": `${SITE_URL}/#firm` },
          description: "Last will and testament, durable power of attorney, healthcare surrogate, living will and HIPAA authorization, prepared and signed with a Florida attorney.",
          areaServed: "South Florida",
          url: `${SITE_URL}/wills/`,
        }}
      />
    </>
  );
}
