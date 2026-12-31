import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarClock, FileText, GitCompareArrows, LayoutGrid, Shield } from "lucide-react";
import Photo from "@/components/Photo";
import { Eyebrow, RowFact } from "@/components/ui";
import { SAMPLE } from "@/lib/portal-sample";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Client portal preview",
  description:
    "A preview of the client portal on a sample matter with fictional people: review an engagement, send a requested document, read the attorney's notes on a draft and ask for a signing time. Nothing is saved or sent.",
};

export default function PortalWelcomePage() {
  return (
    <div className="page-warm">
      <div className="container-site grid gap-6 pb-10 pt-12 sm:pt-14 lg:grid-cols-2 lg:gap-8 lg:pt-16">
        <figure className="rise relative overflow-hidden rounded-4xl shadow-card">
          <Photo
            name="family-6"
            alt="Family completing real estate closing with South Florida attorneys"
            sizes="(min-width: 1024px) 40rem, 100vw"
            className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent px-7 pb-6 pt-16 text-[1.02rem] text-white">
            A private place for the next step.
          </figcaption>
        </figure>

        <section className="panel panel-pad rise" style={{ ["--d" as string]: "80ms" }} aria-labelledby="welcome-title">
          <Eyebrow parts={["Private invitation", "Sample"]} />
          <h1 id="welcome-title" className="mt-4 font-serif text-[2.8rem] leading-none tracking-[-0.01em] text-navy-900 sm:text-[3.4rem]">
            Welcome, {SAMPLE.client.first}.
          </h1>
          <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-ink-700">
            A client would enter the one-time code sent to their verified contact. For this preview the code is filled
            in for you.
          </p>

          <div className="mt-6 grid max-w-[21rem] grid-cols-6 gap-2 sm:gap-2.5" role="img" aria-label={`Sample one-time code ${SAMPLE.code.split("").join(" ")}`}>
            {SAMPLE.code.split("").map((digit, i) => (
              <span
                key={i}
                aria-hidden
                className="rise grid aspect-[5/6] place-items-center rounded-xl bg-gold-100 font-serif text-[1.3rem] text-gold-700 min-[360px]:text-[1.5rem]"
                style={{ ["--d" as string]: `${220 + i * 90}ms` }}
              >
                {digit}
              </span>
            ))}
          </div>

          <Link href="/portal/sample/" className="btn-gold mt-7">
            Verify and continue
            <ArrowRight size={18} aria-hidden />
          </Link>

          <p className="notice-teal mt-6 text-[0.97rem]">
            Sample invitation · {SAMPLE.client.name} is a fictional client. Nothing here is a real matter, and nothing
            you do is saved or sent to the firm.
          </p>
          <p className="mt-5 text-[0.95rem] text-ink-500">
            Are you a client? The portal is not open to clients yet. Call{" "}
            <a href={`tel:${SITE.phones.broward.tel}`} className="link-quiet">
              {SITE.phones.broward.display}
            </a>
            .
          </p>
        </section>
      </div>

      <section className="container-site pb-16 lg:pb-24" aria-labelledby="inside-title">
        <div className="panel panel-pad">
          <h2 id="inside-title" className="title-lg">
            What a client would see
          </h2>
          <div className="mt-3 grid gap-x-10 lg:grid-cols-3">
            {/* Each fact sits in its own cell, so the divider between stacked rows does not show across columns. */}
            <div>
              <RowFact icon={LayoutGrid} title="One next step" sub="What is needed now, and whether it is yours or the office's" />
            </div>
            <div>
              <RowFact icon={FileText} title="Documents the firm asks for" sub="One request at a time, with a history of what was received" />
            </div>
            <div>
              <RowFact icon={BookOpen} title="Notes on the draft" sub="The attorney's notes beside the passage each one is about" />
            </div>
            <div>
              <RowFact icon={GitCompareArrows} title="One home, two timelines" sub="The legal work beside the closing, joined only if the client allows it" />
            </div>
            <div>
              <RowFact icon={Shield} title="What still needs attention" sub="A trust's assets one by one, each marked only on reviewed evidence" />
            </div>
            <div>
              <RowFact icon={CalendarClock} title="A year in review" sub="An optional check-in: one change opens one question" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
