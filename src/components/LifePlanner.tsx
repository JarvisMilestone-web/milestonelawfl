"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarDays, Check, Plus, Printer, RotateCcw, X } from "lucide-react";
import { useAgenda } from "@/lib/agenda";
import { fee, price } from "@/lib/fees";
import { GOALS, ORBIT_ANGLES, agendaId, goalOf, orbitPoint } from "@/lib/life-planner";
import type { GoalId } from "@/lib/life-planner";

/**
 * "What's changing?": a planner that starts from a life event.
 *
 * The visitor picks what is changing. Three subjects sit around their plan;
 * choosing one shows the question to bring to the call. Below are the things
 * to have with them, the published fees that usually come up, and the agenda
 * they are building. Nothing is typed and nothing is sent.
 */

type Lower = "bring" | "fees" | "agenda";

const tabClass = (on: boolean) =>
  `rounded-2xl border px-5 py-4 text-[1.05rem] font-semibold transition-colors ${
    on ? "border-teal-300/70 bg-teal-300/10 text-teal-200" : "border-white/15 bg-white/[0.04] text-white hover:border-white/45"
  }`;

export default function LifePlanner() {
  const agenda = useAgenda();
  const [goalId, setGoalId] = useState<GoalId>("home");
  const [index, setIndex] = useState(0);
  const [lower, setLower] = useState<Lower>("bring");

  const goal = goalOf(goalId);
  const topic = goal.topics[index];
  const id = agendaId(goal.id, topic.id);
  const kept = agenda.has(id);
  const count = agenda.items.length;
  const at = orbitPoint(ORBIT_ANGLES[index]);

  const pickGoal = (next: GoalId) => {
    setGoalId(next);
    setIndex(0);
  };

  return (
    <section className="section-navy">
      <div className="container-site pb-16 pt-14 sm:pt-16 lg:pb-24 lg:pt-20">
        <p className="eyebrow rise">
          Meeting planner
          <span aria-hidden className="sep">/</span>
          Start with a goal
        </p>
        <h1 className="rise mt-5 font-serif text-[2.9rem] leading-[1.03] tracking-[-0.02em] text-white sm:text-[3.9rem] lg:text-[4.6rem]" style={{ ["--d" as string]: "60ms" }}>
          What&apos;s changing <em className="italic text-gold-300">in your life?</em>
        </h1>

        <div className="mt-9 grid gap-3 sm:grid-cols-3" role="group" aria-label="What is changing">
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={g.id === goalId} onClick={() => pickGoal(g.id)} className={tabClass(g.id === goalId)}>
              {g.label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-center lg:gap-10">
          {/* The plan, with its three subjects around it. */}
          <div
            className="relative mx-auto aspect-square w-full max-w-[31rem] overflow-hidden rounded-3xl border border-white/10"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgb(34 118 108 / 0.42), transparent 62%), linear-gradient(rgb(255 255 255 / 0.035) 1px, transparent 1px) 0 0 / 100% 7.14%, linear-gradient(90deg, rgb(255 255 255 / 0.035) 1px, transparent 1px) 0 0 / 7.14% 100%",
            }}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
              <defs>
                <radialGradient id="plan-core" cx="50%" cy="38%" r="70%">
                  <stop offset="0%" stopColor="#2a7c86" />
                  <stop offset="100%" stopColor="#0c2338" />
                </radialGradient>
              </defs>
              <circle cx="50" cy="50" r="38" fill="none" stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.3" />
              <circle
                cx="50"
                cy="50"
                r="33"
                fill="none"
                stroke="rgb(126 220 208 / 0.6)"
                strokeWidth="0.3"
                strokeDasharray="1 1.3"
                className="origin-center animate-[spin_70s_linear_infinite] [transform-box:fill-box] motion-reduce:animate-none"
              />
              <line x1="50" y1="50" x2={at.left} y2={at.top} stroke="rgb(126 220 208 / 0.75)" strokeWidth="0.35" className="transition-all duration-500" />
              <circle cx="50" cy="50" r="23.5" fill="url(#plan-core)" stroke="rgb(126 220 208 / 0.55)" strokeWidth="0.35" />
            </svg>

            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-teal-200">Your plan</p>
                <p className="mt-1 font-serif text-[1.7rem] leading-tight text-white sm:text-[2rem]">{goal.plan}</p>
              </div>
            </div>

            <div role="group" aria-label={`Subjects for ${goal.label.toLowerCase()}`}>
              {goal.topics.map((t, i) => {
                const p = orbitPoint(ORBIT_ANGLES[i]);
                const on = i === index;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setIndex(i)}
                    style={{ left: `${p.left}%`, top: `${p.top}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-3 py-1.5 text-[0.8rem] font-semibold shadow-lg transition-all duration-300 min-[360px]:px-3.5 min-[360px]:py-2 min-[360px]:text-[0.9rem] sm:px-5 sm:py-3 sm:text-[1.02rem] ${
                      on
                        ? "scale-105 border-teal-200 bg-[#123d48] text-teal-100 shadow-[0_0_0_6px_rgb(126_220_208_/_0.14)]"
                        : "border-white/25 bg-navy-800 text-white hover:border-white/60"
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-white/12 bg-white/[0.05] p-7 sm:p-9" aria-live="polite">
            <p className="eyebrow">
              Question 0{index + 1}
              <span aria-hidden className="sep">/</span>
              0{goal.topics.length}
            </p>
            <h2 className="mt-4 font-serif text-[2rem] leading-[1.12] text-white sm:text-[2.4rem]">{topic.question}</h2>
            <p className="mt-4 text-[1.08rem] leading-relaxed text-white/75">{topic.body}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-gold"
                aria-pressed={kept}
                disabled={!kept && agenda.full}
                onClick={() => agenda.toggle({ id, q: topic.question, from: `What's changing · ${goal.label}` })}
              >
                {kept ? <Check size={18} strokeWidth={3} aria-hidden /> : <Plus size={18} strokeWidth={2.6} aria-hidden />}
                {kept ? "On my agenda" : "Add to my agenda"}
              </button>
              <button type="button" className="btn-gold-outline" onClick={() => setIndex((index + 1) % goal.topics.length)}>
                Next question
                <ArrowRight size={17} aria-hidden />
              </button>
            </div>
            {agenda.full && !kept && <p className="mt-4 text-sm text-white/65">Your agenda holds eight questions. Remove one to add another.</p>}
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-3" role="group" aria-label="For your meeting">
          <button type="button" aria-pressed={lower === "bring"} onClick={() => setLower("bring")} className={tabClass(lower === "bring")}>
            What to bring
          </button>
          <button type="button" aria-pressed={lower === "fees"} onClick={() => setLower("fees")} className={tabClass(lower === "fees")}>
            Compare fees
          </button>
          <button type="button" aria-pressed={lower === "agenda"} onClick={() => setLower("agenda")} className={tabClass(lower === "agenda")}>
            My agenda ({count})
          </button>
        </div>

        <div className="mt-4 rounded-3xl border border-white/12 bg-white/[0.045] p-7 sm:p-9">
          {lower === "bring" && (
            <>
              <p className="eyebrow">
                For your meeting <span aria-hidden>·</span> {goal.plan}
              </p>
              <ol className="mt-3">
                {goal.bring.map((item, i) => (
                  <li key={item} className="flex items-baseline gap-4 border-b border-white/12 py-4 text-[1.15rem]">
                    <span aria-hidden className="font-serif text-[1.3rem] text-gold-300">
                      0{i + 1}
                    </span>
                    {item}
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <p className="text-white/70">Bring what you have. Please do not send documents before you are asked.</p>
                <Link href={`/tools/what-to-bring/?for=${goal.matter}`} className="link-quiet inline-flex items-center gap-1.5">
                  Open the full list
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </>
          )}

          {lower === "fees" && (
            <>
              <p className="eyebrow">
                Published flat fees <span aria-hidden>·</span> {goal.plan}
              </p>
              <ul className="mt-3">
                {goal.fees.map((feeId) => {
                  const f = fee(feeId);
                  return (
                    <li key={feeId} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-white/12 py-4">
                      <span>
                        <span className="text-[1.15rem] font-semibold">{f.name}</span>
                        <span className="ml-3 text-white/65">{f.line}</span>
                      </span>
                      <span className="font-serif text-[1.5rem] text-gold-300">{price(f)}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <p className="text-white/70">The call is where the attorney confirms which fee, if any, fits.</p>
                <Link href="/pricing/" className="link-quiet inline-flex items-center gap-1.5">
                  See every fee
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </>
          )}

          {lower === "agenda" && (
            <>
              <p className="eyebrow">Kept in this browser only</p>
              {count === 0 ? (
                <p className="mt-4 text-[1.1rem] text-white/75">Nothing kept yet. Choose a subject above and add its question.</p>
              ) : (
                <ol className="mt-3">
                  {agenda.items.map((q, i) => (
                    <li key={q.id} className="flex items-start gap-4 border-b border-white/12 py-4">
                      <span aria-hidden className="font-serif text-[1.3rem] text-gold-300">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[1.12rem] font-semibold">{q.q}</span>
                        <span className="block text-[0.95rem] text-white/60">{q.from}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => agenda.remove(q.id)}
                        aria-label={`Remove: ${q.q}`}
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <X size={18} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={`/schedule/?topic=${goal.topic}`} className="btn-gold">
                  Choose a time
                  <CalendarDays size={18} aria-hidden />
                </Link>
                {count > 0 && (
                  <Link href="/tools/meeting-planner/?view=summary" className="btn-gold-outline">
                    Print my agenda
                    <Printer size={17} aria-hidden />
                  </Link>
                )}
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-white/70">No names or private files needed.</p>
          <button
            type="button"
            className="btn-gold-outline"
            onClick={() => {
              agenda.clear();
              pickGoal("home");
              setLower("bring");
            }}
          >
            Start over
            <RotateCcw size={17} aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}
