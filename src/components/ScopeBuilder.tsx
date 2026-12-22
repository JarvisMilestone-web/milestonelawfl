"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Printer, RotateCcw } from "lucide-react";
import { fee, money, span } from "@/lib/fees";
import { buildScope } from "@/lib/scope";
import type { ScopeChoice, ScopeTotal } from "@/lib/scope";

/**
 * The scope builder: tick the documents you are thinking about and see what
 * the published fees add up to, on their own and beside each package.
 * Nothing is stored or sent; the list lives on this page until it is printed.
 */

const GROUPS: { title: string; ids: ScopeChoice[] }[] = [
  { title: "Planning documents", ids: ["will", "poa", "healthcare-poa", "living-will", "trust"] },
  { title: "Property", ids: ["deed", "lady-bird-deed", "deed-into-trust"] },
];

function Total({ t }: { t: ScopeTotal }) {
  return (
    <>
      {span(t.low, t.high)}
      {t.recording && <span className="ml-2 text-[0.55em] tracking-normal opacity-80">+ recording</span>}
    </>
  );
}

export default function ScopeBuilder() {
  const [chosen, setChosen] = useState<ScopeChoice[]>(["will", "poa"]);
  const scope = useMemo(() => buildScope(chosen), [chosen]);

  const toggle = (id: ScopeChoice) => setChosen((list) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id]));

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
      <div className="panel panel-pad">
        <p className="text-[0.97rem] text-ink-500">Tick what you are thinking about. One person.</p>
        {GROUPS.map((group) => (
          <fieldset key={group.title} className="mt-6">
            <legend className="eyebrow">{group.title}</legend>
            <div className="mt-3">
              {group.ids.map((id) => {
                const item = fee(id);
                const on = chosen.includes(id);
                return (
                  <label key={id} className="row cursor-pointer !py-4">
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(id)} />
                    <span
                      aria-hidden
                      className={`tile transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-500 ${
                        on ? "!bg-navy-900 !text-white" : "!bg-white !text-transparent shadow-[inset_0_0_0_1.5px_rgb(8_21_39_/_0.25)]"
                      }`}
                    >
                      <Check size={22} strokeWidth={2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="row-title">{item.name}</span>
                      {item.line && <span className="row-sub">{item.line}</span>}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        <button type="button" onClick={() => setChosen([])} className="link-quiet no-print mt-6 inline-flex items-center gap-2">
          <RotateCcw size={16} aria-hidden />
          Clear the list
        </button>
      </div>

      <div className="panel-navy panel-pad self-start lg:sticky lg:top-32" aria-live="polite">
        <p className="eyebrow">Your list</p>
        {scope.lines.length === 0 ? (
          <>
            <h3 className="mt-3 font-serif text-[2.4rem] leading-none">Nothing ticked yet.</h3>
            <p className="lede mt-4">Choose a document on the left to see its published fee.</p>
          </>
        ) : (
          <>
            <h3 className="mt-3 font-serif text-[3rem] leading-none sm:text-[3.6rem]">
              <Total t={scope.alone} />
            </h3>
            <p className="mt-2 text-white/70">Each document on its own</p>
            <ul className="mt-5">
              {scope.lines.map((l) => (
                <li key={l.id} className="row !py-3.5">
                  <span className="row-title flex-1 !text-base !font-medium">{l.name}</span>
                  <span className="shrink-0 font-serif text-[1.3rem]">
                    {span(l.low, l.high)}
                    {l.recording && <span className="ml-1.5 font-sans text-xs text-white/60">+ recording</span>}
                  </span>
                </li>
              ))}
            </ul>

            {scope.packages.map((p) => (
              <div key={p.id} className="mt-5 rounded-2xl border border-white/15 bg-white/[0.05] p-5">
                <p className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-teal-300">A published package to compare</p>
                <p className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 font-serif text-[1.7rem] leading-tight">
                  <span>{p.name}</span>
                  <span>
                    <Total t={p} />
                  </span>
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/70">
                  {money(p.amount)} covers {p.covered.join(", ").toLowerCase()}
                  {p.extra.length > 0 && <>; {p.extra.map((e) => `${e.name.toLowerCase()} added at ${span(e.low, e.high)}`).join(", ")}</>}.
                </p>
              </div>
            ))}
          </>
        )}

        <p className="mt-6 text-sm leading-relaxed text-white/60">
          This is addition on the published fees, for one person. It is not a quote and does not say which documents you
          need. Your written scope and fee come from the firm.
        </p>
        <div className="no-print mt-6 flex flex-wrap gap-3">
          <Link href="/schedule/" className="btn-gold">
            Talk it through
            <ArrowRight size={17} aria-hidden />
          </Link>
          <button type="button" onClick={() => window.print()} className="btn-gold-outline">
            <Printer size={17} aria-hidden />
            Print
          </button>
        </div>
      </div>
    </div>
  );
}
