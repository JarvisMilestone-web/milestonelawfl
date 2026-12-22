import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Languages, MapPin } from "lucide-react";
import CallbackForm from "@/components/CallbackForm";
import { JsonLd, PageHero } from "@/components/ui";
import { LANGUAGES, SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact and directions",
  description:
    "Call Muroff, Milestone & Milestone at 954.454.4522 or 305.682.2324, request a callback, or visit the office at 100 North Federal Highway, Suite 200, Hallandale Beach, Florida.",
};

const directions = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  `${SITE.street}, ${SITE.city}, ${SITE.region} ${SITE.postal}`,
)}`;

export default function ContactPage() {
  return (
    <div className="page-warm">
      <PageHero
        eyebrow={["Contact"]}
        title={
          <>
            Reach <em>a person.</em>
          </>
        }
        lede="Call during office hours, ask us to call you, or book a time for a free 20-minute call with an attorney."
      />

      <div className="container-site grid gap-6 pb-10 lg:grid-cols-2 lg:gap-8">
        <section className="panel-navy panel-pad" aria-labelledby="call">
          <p className="eyebrow">Call the office</p>
          <h2 id="call" className="sr-only">
            Phone numbers, hours and address
          </h2>
          <p className="mt-4">
            <a href={`tel:${SITE.phones.broward.tel}`} className="block font-serif text-[3rem] leading-none text-white no-underline hover:text-gold-300 sm:text-[3.6rem]">
              {SITE.phones.broward.display}
            </a>
            <span className="mt-2 block text-white/70">
              {SITE.phones.broward.area}
              <span aria-hidden className="mx-2">·</span>
              <a href={`tel:${SITE.phones.miamiDade.tel}`} className="text-white no-underline hover:text-gold-300">
                {SITE.phones.miamiDade.display}
              </a>{" "}
              {SITE.phones.miamiDade.area}
            </span>
          </p>

          <dl className="mt-7">
            <div className="row items-start">
              <span className="tile">
                <Clock3 size={22} strokeWidth={1.7} aria-hidden />
              </span>
              <div>
                <dt className="row-title">Office hours</dt>
                <dd className="row-sub">{SITE.hoursLong}</dd>
              </div>
            </div>
            <div className="row items-start">
              <span className="tile">
                <MapPin size={22} strokeWidth={1.7} aria-hidden />
              </span>
              <div>
                <dt className="row-title">Address</dt>
                <dd className="row-sub">
                  {SITE.street}
                  <br />
                  {SITE.city}, {SITE.region} {SITE.postal}
                </dd>
              </div>
            </div>
            <div className="row items-start">
              <span className="tile">
                <Languages size={22} strokeWidth={1.7} aria-hidden />
              </span>
              <div>
                <dt className="row-title">Languages</dt>
                <dd className="row-sub">{LANGUAGES.map((l) => l.label).join(" · ")}</dd>
              </div>
            </div>
          </dl>

          <a href={directions} rel="noopener noreferrer" target="_blank" className="btn-gold-outline mt-7">
            Get directions
            <ArrowUpRight size={17} aria-hidden />
            <span className="sr-only">(opens Google Maps in a new tab)</span>
          </a>
        </section>

        <section className="panel panel-pad" aria-labelledby="callback">
          <p className="eyebrow">Ask us to call you</p>
          <h2 id="callback" className="title-lg mt-3">
            Request a callback
          </h2>
          <div className="mt-6">
            <CallbackForm />
          </div>
        </section>
      </div>

      <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
        <p className="notice-amber">
          <strong className="font-semibold">Facing a deadline?</strong> Call now. A callback request or an online
          appointment cannot protect a deadline.
        </p>
        <p className="notice-teal flex flex-wrap items-center justify-between gap-3">
          <span>Prefer to pick an exact time?</span>
          <Link href="/schedule/" className="inline-flex items-center gap-2 font-semibold text-teal-700 underline underline-offset-4">
            Book a free 20-minute call
            <ArrowRight size={16} aria-hidden />
          </Link>
        </p>
      </div>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ContactPage",
          url: `${SITE_URL}/contact/`,
          mainEntity: { "@id": `${SITE_URL}/#firm` },
        }}
      />
    </div>
  );
}
