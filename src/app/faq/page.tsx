import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AddToAgenda, AgendaLink } from "@/components/AgendaButton";
import CTABanner from "@/components/CTABanner";
import OpenOnHash from "@/components/OpenOnHash";
import { JsonLd, PageHero } from "@/components/ui";
import { QUESTION_TOPIC_ORDER, QUESTION_TOPICS, QUESTIONS, questionsIn } from "@/lib/questions";

export const metadata: Metadata = {
  title: "Common questions",
  description:
    "Plain answers about the first call, wills, trusts, deeds and closings from Muroff, Milestone & Milestone, attorneys in Hallandale Beach, Florida.",
};

export default function FAQPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Common questions"]}
          title={
            <>
              Plain answers, <em>before you call.</em>
            </>
          }
          lede="General information about how the firm works and what the documents do. For your own situation, add the question to your agenda and bring it to the first call."
        >
          <p className="mt-6">
            <AgendaLink className="text-[1.05rem]" />
          </p>
        </PageHero>

        <div className="container-site grid gap-10 pb-16 lg:grid-cols-[16rem_1fr] lg:gap-14 lg:pb-24">
          <nav aria-label="Topics" className="hidden self-start lg:sticky lg:top-32 lg:block">
            <p className="eyebrow">Topics</p>
            <ul className="mt-4 space-y-1">
              {QUESTION_TOPIC_ORDER.map((t) => (
                <li key={t}>
                  <a href={`#${t}`} className="block rounded-xl px-3 py-2 font-semibold text-navy-900 no-underline transition-colors hover:bg-gold-100">
                    {QUESTION_TOPICS[t].title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="space-y-14">
            {QUESTION_TOPIC_ORDER.map((t) => (
              <section key={t} id={t} className="scroll-mt-32" aria-labelledby={`topic-${t}`}>
                <h2 id={`topic-${t}`} className="title-lg">
                  {QUESTION_TOPICS[t].title}
                </h2>
                <p className="mt-2 text-ink-500">{QUESTION_TOPICS[t].blurb}</p>
                <div className="mt-6 space-y-3">
                  {questionsIn(t).map((x) => (
                    <details key={x.id} id={x.id} className="faq-item scroll-mt-32">
                      <summary>{x.q}</summary>
                      <div className="px-6 pb-6">
                        <p className="leading-relaxed text-ink-700">{x.a}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-2.5">
                          <AddToAgenda id={`q-${x.id}`} q={x.q} from="Common questions" />
                          <Link href={x.source.href} className="inline-flex items-center gap-2 rounded-full bg-teal-100 px-4 py-2 text-sm font-semibold text-teal-700 no-underline hover:bg-teal-100/70">
                            More on this: {x.source.label}
                            <ArrowRight size={15} aria-hidden />
                          </Link>
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>

      <OpenOnHash />
      <CTABanner title="Still have a question?" subtitle="Bring it to a free 20-minute call. An attorney calls you at the time you choose." />

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: QUESTIONS.map((x) => ({
            "@type": "Question",
            name: x.q,
            acceptedAnswer: { "@type": "Answer", text: x.a },
          })),
        }}
      />
    </>
  );
}
