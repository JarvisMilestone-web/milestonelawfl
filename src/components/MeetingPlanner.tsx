"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, House, Network, Plus, Printer, RotateCcw, ScrollText, Users, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Photo from "@/components/Photo";
import { useAgenda } from "@/lib/agenda";
import type { AgendaItem } from "@/lib/agenda";
import { PLANNER_TOPICS } from "@/lib/planner";
import { SITE } from "@/lib/site";

/**
 * The meeting planner: "A will, a trust or both?"
 *
 * It never answers that question. It turns it into the questions a visitor
 * brings to the first call, kept in this browser and printable as an agenda.
 */

const TAB_ICON: Record<string, LucideIcon> = { home: House, accounts: BookOpen, roles: Users };

const numberWord = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];

export default function MeetingPlanner() {
  const agenda = useAgenda();
  const [tab, setTab] = useState(0);
  const [view, setView] = useState<"build" | "summary">("build");
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const topic = PLANNER_TOPICS[tab];
  const count = agenda.items.length;

  // A link from another tool can open the summary directly.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("view") === "summary") setView("summary");
  }, []);

  // Move focus to the heading when the view changes, not on first paint.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [view]);

  const item = (side: "will" | "trust"): AgendaItem => ({ id: topic[side].id, q: topic[side].ask, from: `Meeting planner · ${topic.tab}` });

  const keepBoth = () => {
    agenda.add(item("will"));
    agenda.add(item("trust"));
    if (tab < PLANNER_TOPICS.length - 1) setTab(tab + 1);
    else setView("summary");
  };

  if (view === "summary") {
    return (
      <div className="container-site pb-16 pt-14 sm:pt-16 lg:pb-24 lg:pt-20">
        <p className="eyebrow no-print">
          Meeting planner
          <span aria-hidden className="sep">/</span>
          Your summary
        </p>
        {/* Printed header: the page prints as a one-sheet agenda. */}
        <div className="print-only mb-8 border-b border-navy-900/30 pb-4">
          <p className="font-serif text-[1.6rem] leading-none text-navy-900">{SITE.shortName}</p>
          <p className="mt-1 text-sm text-ink-700">
            Attorneys at Law · {SITE.phones.broward.display} · {SITE.street}, {SITE.city}
          </p>
        </div>
        <h1 ref={heading} tabIndex={-1} className="display mt-5 outline-none">
          {count === 0 ? (
            <>
              No questions <em>kept yet.</em>
            </>
          ) : (
            <>
              {numberWord[count] ?? count} {count === 1 ? "question" : "questions"} for <em>your call.</em>
            </>
          )}
        </h1>
        <p className="lede mt-5 max-w-3xl">
          {count === 0
            ? "Go back and keep the questions that fit. They stay in this browser and are never sent to the firm."
            : "Kept in this browser only. Print the list or keep this page open during the call."}
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
          <section className="panel panel-pad" aria-label="Your agenda">
            {count === 0 ? (
              <p className="text-ink-500">Your agenda is empty.</p>
            ) : (
              <ol>
                {agenda.items.map((q, i) => (
                  <li key={q.id} className="row items-start">
                    <span aria-hidden className="tile font-serif text-[1.3rem] text-navy-900">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="row-title">{q.q}</span>
                      <span className="row-sub">{q.from}</span>
                      <span aria-hidden className="print-only mt-6 block border-b border-navy-900/25" />
                      <span aria-hidden className="print-only mt-7 block border-b border-navy-900/25" />
                    </span>
                    <button
                      type="button"
                      onClick={() => agenda.remove(q.id)}
                      aria-label={`Remove: ${q.q}`}
                      className="no-print grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-400 transition-colors hover:bg-navy-900/5 hover:text-navy-900"
                    >
                      <X size={18} aria-hidden />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div className="no-print mt-7 flex flex-wrap gap-3">
              <button type="button" className="btn-ghost" onClick={() => window.print()} disabled={count === 0}>
                Print agenda
                <Printer size={17} aria-hidden />
              </button>
              <button type="button" className="btn-ghost" onClick={() => setView("build")}>
                Add questions
                <Plus size={17} aria-hidden />
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  agenda.clear();
                  setTab(0);
                  setView("build");
                }}
              >
                Start over
                <RotateCcw size={17} aria-hidden />
              </button>
            </div>
            <p className="print-only mt-8 text-sm text-ink-700">
              Have nearby: the address of the property, any will, trust or deed you already have, and a date the lawyer
              should know about. This list is general preparation, not legal advice.
            </p>
          </section>

          <aside className="panel-navy panel-pad no-print self-start" aria-label="Next step">
            <p className="eyebrow">Next step</p>
            <h2 className="mt-3 font-serif text-[2.8rem] leading-none sm:text-[3.3rem]">Talk it through.</h2>
            <p className="lede mt-5">
              Keep your questions with you. We only need contact details and an available time to arrange the call.
            </p>
            <Link href="/schedule/?topic=wills-trusts" className="btn-gold mt-8">
              Choose a time
              <ArrowRight size={17} aria-hidden />
            </Link>
            <p className="mt-8 text-white/75">
              Prefer the phone?{" "}
              <a href={`tel:${SITE.phones.broward.tel}`} className="ml-1 font-semibold text-white no-underline hover:text-gold-300">
                {SITE.phones.broward.display}
              </a>
            </p>
          </aside>
        </div>
      </div>
    );
  }

  const Icon = TAB_ICON[topic.id];
  return (
    <div className="container-site pb-16 pt-14 sm:pt-16 lg:pb-24 lg:pt-20">
      <p className="eyebrow">
        Meeting planner
        <span aria-hidden className="sep">/</span>
        No names, no documents
      </p>
      <h1 ref={heading} tabIndex={-1} className="display mt-5 outline-none">
        A will, a trust <em>or both?</em>
      </h1>
      <p className="lede mt-5 max-w-3xl">Start with one question. Which part of your life are you thinking about?</p>

      <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:gap-8">
        <figure className="relative hidden overflow-hidden rounded-4xl shadow-card lg:block">
          <Photo
            name="family-4"
            alt="A couple reading a document together at a table by the water"
            sizes="(min-width: 1024px) 40rem, 100vw"
            className="h-full min-h-[32rem] w-full object-cover"
          />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 to-transparent px-8 pb-7 pt-20 text-[1.05rem] text-white">
            Estate planning
            <span aria-hidden className="mx-3 opacity-70">/</span>
            Conversation guide {String(tab + 1).padStart(2, "0")}
          </figcaption>
        </figure>

        <section className="panel panel-pad" aria-label="Choose your questions">
          <div role="tablist" aria-label="Part of your life" className="flex flex-wrap gap-2.5">
            {PLANNER_TOPICS.map((t, i) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`planner-tab-${t.id}`}
                aria-selected={tab === i}
                aria-controls="planner-panel"
                tabIndex={tab === i ? 0 : -1}
                onClick={() => setTab(i)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  e.preventDefault();
                  const next = (i + (e.key === "ArrowRight" ? 1 : PLANNER_TOPICS.length - 1)) % PLANNER_TOPICS.length;
                  setTab(next);
                  document.getElementById(`planner-tab-${PLANNER_TOPICS[next].id}`)?.focus();
                }}
                className="chip"
              >
                {t.tab}
              </button>
            ))}
          </div>

          <div id="planner-panel" role="tabpanel" aria-labelledby={`planner-tab-${topic.id}`} className="mt-8">
            <h2 className="flex items-start gap-4 font-serif text-[2.2rem] leading-tight text-navy-900 sm:text-[2.5rem]">
              <Icon size={30} strokeWidth={1.5} aria-hidden className="mt-2 hidden shrink-0 text-gold-600 sm:block" />
              {topic.question}
            </h2>
            <p className="lede mt-4">{topic.body}</p>

            <div className="mt-6">
              {(["will", "trust"] as const).map((side) => {
                const on = agenda.has(topic[side].id);
                const SideIcon = side === "will" ? ScrollText : Network;
                return (
                  <button key={side} type="button" aria-pressed={on} onClick={() => agenda.toggle(item(side))} className="row w-full text-left">
                    <span className={`tile transition-colors ${on ? "!bg-navy-900 !text-white" : ""}`}>
                      {on ? <Check size={22} strokeWidth={2} aria-hidden /> : <SideIcon size={22} strokeWidth={1.7} aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="row-title">{topic[side].title}</span>
                      <span className="row-sub">{topic[side].ask}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-ink-500">{on ? "Kept" : <ChevronRight size={18} aria-hidden className="row-chevron opacity-70" />}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" className="btn-gold" onClick={keepBoth}>
                Keep both questions
                <ArrowRight size={17} aria-hidden />
              </button>
              <button type="button" className="link-quiet" onClick={() => setView("summary")}>
                {agenda.ready && count > 0 ? `See my agenda (${count})` : "See my agenda"}
              </button>
            </div>
            <p aria-live="polite" className="mt-5 text-sm text-ink-500">
              {agenda.full
                ? "Your agenda is full: eight questions is plenty for a 20-minute call."
                : "This tool does not say which document you need. It builds the list you bring."}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
