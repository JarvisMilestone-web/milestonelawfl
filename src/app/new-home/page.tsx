import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, FileCheck2, Layers } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import FeeList from "@/components/FeeList";
import NewHomeQuestions from "@/components/NewHomeQuestions";
import Photo from "@/components/Photo";
import { Eyebrow, JsonLd, RowFact, RowLink } from "@/components/ui";
import { NEW_HOME_FEES, NEW_HOME_READY } from "@/lib/new-home";
import { SITE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "You got the keys. Now check the deed.",
  description:
    "Just bought a home in South Florida? If you already have a will or a trust, bring one question to an attorney: how does this home fit the plan? Two taps give you the questions to ask. No account and no document upload.",
};

export default function NewHomePage() {
  return (
    <>
      <div className="page-warm">
        <div className="container-site grid items-center gap-10 pb-14 pt-12 sm:pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pb-20 lg:pt-20">
          <div className="min-w-0">
            <Eyebrow parts={["South Florida", "After a move"]} className="rise" />
            <h1 className="display rise mt-5 text-balance" style={{ ["--d" as string]: "60ms" }}>
              You got the keys.
              <br />
              <em>Now check the deed.</em>
            </h1>
            <p className="lede rise mt-6 max-w-xl text-pretty" style={{ ["--d" as string]: "120ms" }}>
              If you already have a will or a trust, bring one question to your attorney. How does this home fit the
              plan?
            </p>
            <div className="rise mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap" style={{ ["--d" as string]: "180ms" }}>
              <Link href="/tools/home-layers/" className="btn-gold">
                Explore a sample home
                <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href="/schedule/?topic=deed-review" className="btn-ghost">
                Book a call
                <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
            <p className="notice-teal rise mt-8 max-w-xl" style={{ ["--d" as string]: "240ms" }}>
              No account or document upload required.
            </p>
          </div>

          <figure className="rise relative overflow-hidden rounded-4xl shadow-card" style={{ ["--d" as string]: "120ms" }}>
            <Photo
              name="family-7"
              alt="Family reviewing estate documents with South Florida attorney"
              sizes="(min-width: 1024px) 38rem, 100vw"
              className="aspect-[4/3] h-full w-full object-cover lg:aspect-[1/1]"
              priority
            />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 via-navy-950/40 to-transparent px-6 pb-6 pt-16 text-[1.02rem] font-medium text-white sm:px-8">
              {SITE.city}
              <span aria-hidden className="mx-3 opacity-70">/</span>
              <a href={`tel:${SITE.phones.broward.tel}`} className="text-white no-underline hover:text-gold-300">
                {SITE.phones.broward.display}
              </a>
            </figcaption>
          </figure>
        </div>
      </div>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="have">
        <div className="container-site">
          <Eyebrow parts={["Start here", "Nothing to type"]} />
          <h2 id="have" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
            What do you <em>already have?</em>
          </h2>
          <p className="lede mt-5 max-w-3xl">
            A purchase ends with a new deed. Whether a will or a trust written earlier takes that home into account
            is a question for an attorney, and a good one to bring to a first call.
          </p>
          <div className="mt-10">
            <NewHomeQuestions />
          </div>
        </div>
      </section>

      <section className="page-warm py-16 sm:py-20 lg:py-24" aria-labelledby="closer">
        <div className="container-site grid gap-6 lg:grid-cols-2 lg:gap-8">
          <div className="panel-navy panel-pad">
            <p className="eyebrow">Look closer</p>
            <h2 id="closer" className="title-lg mt-3">
              Two examples, no address needed.
            </h2>
            <div className="mt-4">
              <RowLink href="/tools/home-layers/" icon={Layers} title="The home in four layers" sub="Deed, trust, recording and aftercare, on a sample home" />
              <RowLink href="/tools/deed-recorded/" icon={FileCheck2} title="Has the deed been recorded?" sub="Work a sample file from signing to proof" />
              <RowLink href="/tools/what-to-bring/" icon={ClipboardCheck} title="What to have ready" sub="A list for the first call and for signing day" />
            </div>
          </div>

          <div className="panel panel-pad">
            <p className="eyebrow">For the call</p>
            <h2 className="title-lg mt-3">Have these nearby.</h2>
            <div className="mt-4">
              {NEW_HOME_READY.map((r) => (
                <RowFact key={r.title} icon={ClipboardCheck} title={r.title} sub={r.sub} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20 lg:py-24" aria-labelledby="new-home-fees">
        <div className="container-site grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
          <div>
            <p className="eyebrow">Published flat fees</p>
            <h2 id="new-home-fees" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              What it may <em>cost.</em>
            </h2>
            <p className="lede mt-6">
              These are the fees that most often come up after a purchase. Which of them applies to you, if any, is
              decided with an attorney, and your own fee is set out in writing before work begins.
            </p>
            <Link href="/pricing/" className="btn-ghost mt-7">
              See every fee
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <div className="panel panel-pad self-start">
            <FeeList ids={[...NEW_HOME_FEES]} />
            <p className="mt-5 text-sm leading-relaxed text-ink-500">
              Recording charges and documentary stamp tax are paid to the county and the state and are separate from the
              firm&apos;s fee.
            </p>
          </div>
        </div>
      </section>

      <CTABanner title="Bring the question." subtitle="A free 20-minute call with an attorney. Have the property address and any deed, will or trust you already hold nearby." />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "You got the keys. Now check the deed.",
          about: "Questions to bring to an attorney after buying a home in Florida: the deed, the recording and an existing will or trust.",
          publisher: { "@id": `${SITE_URL}/#firm` },
          url: `${SITE_URL}/new-home/`,
        }}
      />
    </>
  );
}
