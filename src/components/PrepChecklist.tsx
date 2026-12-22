"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, House, KeyRound, Landmark, Printer, RotateCcw, ScrollText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AddToAgenda, AgendaLink } from "@/components/AgendaButton";
import {
  EMPTY_CHECKLIST,
  GROUPS,
  GROUP_ORDER,
  MATTERS,
  checklistFor,
  factsFor,
  isMatter,
  matterOf,
  parseSaved,
  progress,
  stageLabel,
} from "@/lib/checklist";
import type { ChecklistItem, FactId, MatterId, SavedChecklist, StageId } from "@/lib/checklist";
import { SITE } from "@/lib/site";

/**
 * "What to have ready": a list that changes with what the call is about.
 *
 * The visitor picks a subject, ticks what applies and ticks things off as
 * they gather them. Only the list's own ids are kept, in this browser. Nothing
 * is typed, so nothing about a matter can be stored or sent.
 */

const KEY = "ms-checklist";
const ICON: Record<MatterId, LucideIcon> = { will: ScrollText, trust: Landmark, deed: KeyRound, closing: House };
const STAGES: readonly StageId[] = ["call", "signing"];

function heading(matter: MatterId, stage: StageId): string {
  const about = matterOf(matter).about;
  if (stage === "call") return `The first call about ${about}`;
  return matter === "closing" ? `Closing day for ${about}` : `Signing day for ${about}`;
}

export default function PrepChecklist() {
  const [state, setState] = useState<SavedChecklist>(EMPTY_CHECKLIST);
  const [ready, setReady] = useState(false);

  // Read what this browser kept. A link can also open the list on one subject.
  useEffect(() => {
    let saved = EMPTY_CHECKLIST;
    try {
      saved = parseSaved(JSON.parse(window.localStorage.getItem(KEY) ?? "null"));
    } catch {
      /* nothing kept, or storage is closed: start empty */
    }
    const asked = new URLSearchParams(window.location.search).get("for");
    if (isMatter(asked)) saved = { ...saved, matter: asked };
    setState(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* a private window may refuse storage; the list then lasts for this page only */
    }
  }, [state, ready]);

  const { matter, stage, facts, done } = state;
  const items = useMemo(() => checklistFor(matter, stage, facts), [matter, stage, facts]);
  const tally = progress(items, done);
  const topic = matterOf(matter).topic;

  const toggleFact = (id: FactId) =>
    setState((s) => ({ ...s, facts: s.facts.includes(id) ? s.facts.filter((f) => f !== id) : [...s.facts, id] }));
  const toggleDone = (id: string) =>
    setState((s) => ({ ...s, done: s.done.includes(id) ? s.done.filter((d) => d !== id) : [...s.done, id] }));

  return (
    <div className="container-site grid gap-6 pb-16 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-8 lg:pb-24">
      {/* Stays in view beside the list, but only on a screen tall enough to show all of it. */}
      <div className="no-print lg:[@media(min-height:1000px)]:sticky lg:[@media(min-height:1000px)]:top-28">
        <section className="panel panel-pad" aria-label="About your call">
          <fieldset>
            <legend className="eyebrow">1 · What is it about?</legend>
            <div className="mt-4 grid gap-2.5">
              {MATTERS.map((m) => {
                const on = m.id === matter;
                const Icon = ICON[m.id];
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-4 rounded-2xl border px-4 py-3.5 transition-colors focus-within:ring-2 focus-within:ring-gold-500 focus-within:ring-offset-2 ${
                      on ? "border-navy-900 bg-navy-900 text-white" : "border-navy-900/15 bg-white text-navy-900 hover:border-navy-900/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="matter"
                      value={m.id}
                      className="sr-only"
                      checked={on}
                      onChange={() => setState((s) => ({ ...s, matter: m.id }))}
                    />
                    <span aria-hidden className={`tile ${on ? "!bg-white/10 !text-gold-300" : ""}`}>
                      <Icon size={22} strokeWidth={1.6} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[1.06rem] font-semibold leading-snug">{m.label}</span>
                      <span className={`block text-[0.95rem] leading-snug ${on ? "text-white/70" : "text-ink-500"}`}>{m.sub}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <p className="eyebrow mt-8" id="facts-label">
            2 · Anything that applies?
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5" role="group" aria-labelledby="facts-label">
            {factsFor(matter).map((f) => {
              const on = facts.includes(f.id);
              return (
                <button key={f.id} type="button" className="chip text-left" aria-pressed={on} onClick={() => toggleFact(f.id)}>
                  {on && <Check size={15} strokeWidth={3} aria-hidden />}
                  {f.label}
                </button>
              );
            })}
          </div>

          <p className="eyebrow mt-8" id="stage-label">
            3 · Which day?
          </p>
          <div className="mt-4 inline-flex rounded-full border border-navy-900/20 bg-white p-1" role="group" aria-labelledby="stage-label">
            {STAGES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={stage === s}
                onClick={() => setState((x) => ({ ...x, stage: s }))}
                className={`rounded-full px-5 py-2.5 text-[0.95rem] font-semibold transition-colors ${
                  stage === s ? "bg-navy-900 text-white" : "text-navy-900 hover:bg-navy-900/5"
                }`}
              >
                {stageLabel(matter, s)}
              </button>
            ))}
          </div>

          <p className="mt-7 text-[0.95rem] leading-relaxed text-ink-500">
            Nothing you tick is sent to the firm. It is kept in this browser, so the list is still here when you come
            back.
          </p>
        </section>
      </div>

      <section className="panel panel-pad" aria-labelledby="list-title">
        {/* Printed header: the list prints as a one-sheet checklist. */}
        <div className="print-only mb-8 border-b border-navy-900/30 pb-4">
          <p className="font-serif text-[1.6rem] leading-none text-navy-900">{SITE.shortName}</p>
          <p className="mt-1 text-sm text-ink-700">
            Attorneys at Law · {SITE.phones.broward.display} · {SITE.street}, {SITE.city}
          </p>
        </div>

        <p className="eyebrow">Your list</p>
        <h2 id="list-title" className="title-lg mt-3">
          {heading(matter, stage)}
        </h2>

        <div className="no-print mt-5 flex items-center gap-4">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-navy-900/10"
            role="progressbar"
            aria-label="Items ready"
            aria-valuemin={0}
            aria-valuemax={tally.total}
            aria-valuenow={tally.done}
          >
            <div
              className="h-full rounded-full bg-gold-500 transition-[width] duration-500 ease-out"
              style={{ width: `${tally.total ? (tally.done / tally.total) * 100 : 0}%` }}
            />
          </div>
          <p className="shrink-0 text-[0.95rem] font-semibold text-navy-900" aria-live="polite">
            {tally.done} of {tally.total} ready
          </p>
        </div>

        {matter === "closing" && stage === "call" && (
          <p className="notice-amber mt-6">
            Is a contract deadline days away? Do not wait for a booked call. Phone the office on{" "}
            <a href={`tel:${SITE.phones.broward.tel}`} className="font-semibold underline underline-offset-4">
              {SITE.phones.broward.display}
            </a>
            .
          </p>
        )}

        {GROUP_ORDER.map((g) => {
          const rows = items.filter((i) => i.group === g);
          if (rows.length === 0) return null;
          return (
            <div key={g} className="mt-9">
              <h3 className="font-serif text-[1.55rem] leading-tight text-navy-900">{GROUPS[g].title}</h3>
              <p className="mt-1 text-[0.95rem] text-ink-500">{GROUPS[g].blurb}</p>
              <ul className="mt-3">
                {rows.map((i) =>
                  g === "ask" ? (
                    <AskRow key={i.id} item={i} from={`Preparation list · ${stageLabel(matter, stage)}`} />
                  ) : (
                    <TickRow key={i.id} item={i} ticked={done.includes(i.id)} onToggle={() => toggleDone(i.id)} />
                  ),
                )}
              </ul>
            </div>
          );
        })}

        <div className="no-print mt-9 flex flex-wrap items-center gap-3">
          <Link href={`/schedule/?topic=${topic}`} className="btn-gold">
            Choose a time
            <CalendarDays size={18} aria-hidden />
          </Link>
          <button type="button" className="btn-ghost" onClick={() => window.print()}>
            Print this list
            <Printer size={17} aria-hidden />
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setState((s) => ({ ...EMPTY_CHECKLIST, matter: s.matter }))}
          >
            Start over
            <RotateCcw size={17} aria-hidden />
          </button>
          <AgendaLink className="ml-1" />
        </div>

        <p className="mt-7 text-[0.92rem] leading-relaxed text-ink-500">
          This list is general preparation, not legal advice, and using it does not make you a client of the firm.
          Please do not send documents before you are asked.
        </p>
      </section>
    </div>
  );
}

function Why({ item }: { item: ChecklistItem }) {
  return (
    <>
      <span className="row-sub">{item.why}</span>
      {item.link && (
        <Link href={item.link.href} className="link-quiet no-print mt-2 inline-flex items-center gap-1.5 text-[0.95rem]">
          {item.link.label}
          <ArrowRight size={15} aria-hidden />
        </Link>
      )}
    </>
  );
}

function TickRow({ item, ticked, onToggle }: { item: ChecklistItem; ticked: boolean; onToggle: () => void }) {
  const id = `tick-${item.id}`;
  return (
    <li className="flex items-start gap-4 border-t border-navy-900/10 py-4 first:border-t-0">
      <input id={id} type="checkbox" className="peer sr-only" checked={ticked} onChange={onToggle} />
      <label
        htmlFor={id}
        aria-hidden
        className={`mt-0.5 grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-lg border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-gold-500 peer-focus-visible:ring-offset-2 print:border-navy-900 print:bg-white print:text-navy-900 ${
          ticked ? "border-navy-900 bg-navy-900 text-white" : "border-navy-900/35 bg-white text-transparent"
        }`}
      >
        <Check size={17} strokeWidth={3} />
      </label>
      <span className="min-w-0 flex-1">
        <label htmlFor={id} className={`row-title cursor-pointer ${ticked ? "!text-ink-500" : ""}`}>
          {item.text}
        </label>
        <Why item={item} />
      </span>
    </li>
  );
}

function AskRow({ item, from }: { item: ChecklistItem; from: string }) {
  return (
    <li className="flex flex-col gap-3 border-t border-navy-900/10 py-4 first:border-t-0 sm:flex-row sm:items-start sm:gap-4">
      <span className="min-w-0 flex-1">
        <span className="row-title">{item.text}</span>
        <Why item={item} />
        <span aria-hidden className="print-only mt-6 block border-b border-navy-900/25" />
      </span>
      <span className="no-print shrink-0">
        <AddToAgenda id={`prep-${item.id}`} q={item.text} from={from} />
      </span>
    </li>
  );
}
