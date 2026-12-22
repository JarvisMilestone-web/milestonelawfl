import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, EyeOff, HeartHandshake, Info, Landmark, RefreshCw, Users } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import Photo from "@/components/Photo";
import { JsonLd, PageHero, RowFact } from "@/components/ui";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Revocable living trusts",
  description:
    "A Florida revocable living trust with its pour-over will and supporting documents, and a check that your deed and accounts match it. Published flat fees. Hallandale Beach.",
};

export default function TrustsPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Estate planning", "Trusts"]}
          title={
            <>
              A trust is only as good as <em>what it owns.</em>
            </>
          }
          lede="A revocable living trust keeps a home and other assets under one set of instructions. It works when the documents, the deed and the accounts agree. That is what we check with you."
        />

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="asks">
            <h2 id="asks" className="title-lg">
              What people ask a trust to do
            </h2>
            <div className="mt-4">
              <RowFact icon={Landmark} title="Pass assets without a probate court" sub="Applies to what has been properly titled in the trust" />
              <RowFact icon={EyeOff} title="Keep family matters private" sub="A trust is usually not filed with the court the way a will is" />
              <RowFact icon={HeartHandshake} title="Provide for incapacity" sub="Your successor trustee can manage what the trust owns" />
              <RowFact icon={RefreshCw} title="Stay flexible" sub="You can change or revoke it during your lifetime" />
              <RowFact icon={Users} title="Plan for a blended family" sub="Say who receives what, and when" />
            </div>
            <p className="notice-amber mt-6 flex items-start gap-3 text-[0.97rem]">
              <Info size={20} aria-hidden className="mt-0.5 shrink-0" />
              <span>
                A revocable trust does not shield assets from your own creditors and is not a tax strategy. Ask what
                applies to your situation.
              </span>
            </p>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="trust-fees">
            <p className="eyebrow">Published flat fees</p>
            <h2 id="trust-fees" className="title-lg mt-3">
              What it costs
            </h2>
            <div className="mt-4">
              <FeeList ids={["trust-package", "trust-package-beneficiary", "trust-package-joint", "trust-package-separate", "trust", "trust-joint", "deed-into-trust"]} />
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

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="funding">
        <div className="container-site grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <p className="eyebrow">After signing</p>
            <h2 id="funding" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Signing is the start. <em>Funding finishes it.</em>
            </h2>
            <div className="prose-site mt-6">
              <p>
                A trust controls only what has been transferred to it. For a home that means a new deed, recorded with
                the county. For accounts it means a change of title or of beneficiary.
              </p>
              <p>
                We list each asset with you and say which step applies to it, so a signed trust is not mistaken for a
                finished one.
              </p>
            </div>
            <Link href="/milestone-complete/" className="link-quiet mt-7 inline-flex items-center gap-2 text-[1.05rem]">
              Buying a home as well? See the Milestone Complete
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <div className="overflow-hidden rounded-4xl shadow-card">
            <Photo
              name="family-2"
              alt="Three generations of a family talking together at home"
              sizes="(min-width: 1024px) 40rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      <CTABanner />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Revocable living trusts",
          provider: { "@id": `${SITE_URL}/#firm` },
          description: "Revocable living trusts with a pour-over will and supporting documents, and help transferring a home and accounts into the trust.",
          areaServed: "South Florida",
          url: `${SITE_URL}/trusts/`,
        }}
      />
    </>
  );
}
