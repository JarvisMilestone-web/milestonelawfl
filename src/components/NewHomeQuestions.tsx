"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, FileCheck2, KeyRound, ScrollText } from "lucide-react";
import { AddToAgenda } from "@/components/AgendaButton";
import { AGENDA_LIMIT, useAgenda } from "@/lib/agenda";
import { DEED_ANSWERS, PLAN_ANSWERS, headingFor, questionsFor } from "@/lib/new-home";
import type { DeedAnswer, PlanAnswer } from "@/lib/new-home";

/**
 * "What do you already have?": two taps, three questions for the first call.
 * Nothing is typed. The answers change which prepared questions are shown and
 * go nowhere else.
 */

const pick = "rounded-full border px-5 py-2.5 text-[0.97rem] font-semibold transition-colors";
const pickOn = "border-gold-300 bg-gold-300 text-navy-900";
const pickOff = "border-white/25 text-white hover:border-white/70";

export default function NewHomeQuestions() {
  const agenda = useAgenda();
  const [plan, setPlan] = useState<PlanAnswer>("will");
  const [deed, setDeed] = useState<DeedAnswer>("not-yet");
  const questions = questionsFor(plan, deed);
  const waiting = questions.filter((q) => !agenda.has(q.id));
  const room = AGENDA_LIMIT - agenda.items.length;

  return (
    <div className="grid gap-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-8">
      <section className="panel-navy panel-pad self-start" aria-labelledby="have-title">
        <p className="eyebrow">Two taps</p>
        <h3 id="have-title" className="title-lg mt-3">
          What is true today?
        </h3>

        <div className="mt-7" role="group" aria-labelledby="have-plan">
          <p id="have-plan" className="flex items-center gap-2.5 font-semibold text-white">
            <ScrollText size={18} strokeWidth={1.7} aria-hidden className="text-gold-300" />
            I already have
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {PLAN_ANSWERS.map((a) => (
              <button key={a.id} type="button" aria-pressed={plan === a.id} onClick={() => setPlan(a.id)} className={`${pick} ${plan === a.id ? pickOn : pickOff}`}>
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7" role="group" aria-labelledby="have-deed">
          <p id="have-deed" className="flex items-center gap-2.5 font-semibold text-white">
            <FileCheck2 size={18} strokeWidth={1.7} aria-hidden className="text-gold-300" />
            I have seen the recorded deed
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            {DEED_ANSWERS.map((a) => (
              <button key={a.id} type="button" aria-pressed={deed === a.id} onClick={() => setDeed(a.id)} className={`${pick} ${deed === a.id ? pickOn : pickOff}`}>
                {a.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-8 flex items-start gap-2.5 text-[0.95rem] leading-relaxed text-white/70">
          <KeyRound size={17} aria-hidden className="mt-0.5 shrink-0 text-teal-300" />
          Your taps stay on this page. They are not saved and they are not sent to the firm.
        </p>
      </section>

      <section className="panel panel-pad" aria-labelledby="ask-title" aria-live="polite">
        <p className="eyebrow">Bring these</p>
        <h3 id="ask-title" className="title-lg mt-3">
          {headingFor(plan)}
        </h3>
        {/* Keyed so the three questions rise in again when an answer changes. */}
        <ol key={`${plan}-${deed}`} className="mt-4">
          {questions.map((q, i) => (
            <li key={q.id} className="row rise items-start" style={{ ["--d" as string]: `${i * 70}ms` }}>
              <span aria-hidden className="tile font-serif text-[1.3rem] text-navy-900">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="row-title">{q.q}</span>
                <span className="row-sub">{q.note}</span>
                <span className="mt-3 block">
                  <AddToAgenda id={q.id} q={q.q} from={q.from} />
                </span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-navy-900/10 pt-6">
          {waiting.length === 0 ? (
            <p className="badge-teal">
              <Check size={15} strokeWidth={3} aria-hidden className="mr-1.5" />
              All three are on your agenda
            </p>
          ) : (
            <button type="button" className="btn-navy btn-sm disabled:cursor-not-allowed disabled:opacity-50" disabled={!agenda.ready || room < waiting.length} onClick={() => waiting.forEach((q) => agenda.add({ id: q.id, q: q.q, from: q.from }))}>
              {waiting.length === questions.length ? "Add all three" : waiting.length === 1 ? "Add the last one" : `Add the other ${waiting.length === 2 ? "two" : waiting.length}`}
              <ArrowRight size={16} aria-hidden />
            </button>
          )}
          {agenda.ready && agenda.items.length > 0 && (
            <Link href="/tools/meeting-planner/?view=summary" className="link-quiet">
              See my agenda ({agenda.items.length})
            </Link>
          )}
        </div>
        {agenda.ready && room < waiting.length && (
          <p className="mt-3 text-sm text-ink-500">Your agenda holds {AGENDA_LIMIT} questions, which is plenty for a 20-minute call. Remove one to add another.</p>
        )}
      </section>
    </div>
  );
}
