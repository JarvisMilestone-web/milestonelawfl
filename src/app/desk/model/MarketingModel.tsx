"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { EXAMPLE, FIELDS, dollars, model, oneDecimal, shown } from "@/lib/marketing-model";
import type { ModelInputs } from "@/lib/marketing-model";

/**
 * "What would a retained matter cost?": the firm's own planning sum.
 *
 * Six assumptions on sliders, and what follows from them. It reads none of
 * the firm's real figures and keeps nothing: closing the page forgets it.
 */

export default function MarketingModel() {
  const [inputs, setInputs] = useState<ModelInputs>(EXAMPLE);
  const result = model(inputs);
  const changed = FIELDS.some((f) => inputs[f.id] !== EXAMPLE[f.id]);
  const loss = result.afterMedia < 0;

  const volume = [
    { label: "Qualified inquiries", value: result.inquiries },
    { label: "Bookings", value: result.bookings },
    { label: "Meetings held", value: result.held },
    { label: "Retained matters", value: result.retained },
  ];
  const widest = Math.max(result.inquiries, 0.0001);

  return (
    <section className="section-navy min-h-[70vh]">
      <div className="container-site pb-16 pt-12 sm:pt-14 lg:pb-24 lg:pt-16">
        <Link href="/desk/" className="inline-flex items-center gap-2 text-[0.95rem] font-semibold text-white/75 no-underline hover:text-white">
          <ArrowLeft size={16} aria-hidden />
          Staff desk
        </Link>
        <p className="eyebrow mt-7 !text-teal-200">
          Planning assumptions
          <span aria-hidden className="sep">/</span>
          Monthly
        </p>
        <h1 className="mt-4 font-serif text-[2.6rem] leading-[1.05] tracking-[-0.015em] text-white sm:text-[3.4rem]">What would a retained matter cost?</h1>

        <div className="mt-9 grid gap-8 lg:grid-cols-2 lg:gap-10">
          <form className="space-y-7" onSubmit={(e) => e.preventDefault()} aria-label="Assumptions">
            {FIELDS.map((f) => (
              <label key={f.id} className="block">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-[1.12rem]">{f.label}</span>
                  <span className="text-[1.12rem] font-semibold tabular-nums text-gold-300">{shown(f, inputs[f.id])}</span>
                </span>
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={inputs[f.id]}
                  aria-valuetext={shown(f, inputs[f.id])}
                  onChange={(e) => setInputs((s) => ({ ...s, [f.id]: Number(e.target.value) }))}
                  className="mt-3 h-2 w-full cursor-pointer accent-teal-300"
                />
              </label>
            ))}
            <button type="button" className="btn-gold-outline" disabled={!changed} onClick={() => setInputs(EXAMPLE)}>
              Restore example
              <RotateCcw size={16} aria-hidden />
            </button>
          </form>

          <div className="space-y-5" aria-live="polite">
            <div className="rounded-3xl border border-white/12 bg-white/[0.05] p-7 sm:p-8">
              <p className="eyebrow">
                After media <span aria-hidden>·</span> before overhead
              </p>
              <p className={`mt-3 font-serif text-[3.4rem] leading-none tabular-nums sm:text-[4rem] ${loss ? "text-amber-300" : "text-teal-200"}`}>{dollars(result.afterMedia)}</p>
              <p className="mt-4 text-[1.05rem] text-white/75">
                {oneDecimal(result.retained)} retained matters × {dollars(inputs.contribution)} less {dollars(inputs.media)} media
              </p>
              {loss && <p className="mt-3 text-amber-300">At these assumptions the spend does not pay for itself.</p>}
              <dl className="mt-5">
                <div className="flex items-baseline justify-between gap-4 border-b border-white/12 py-3.5 text-[1.12rem]">
                  <dt>Acquisition cost</dt>
                  <dd className="font-semibold tabular-nums">{result.acquisitionCost === null ? "No matters retained" : dollars(result.acquisitionCost)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3.5 text-[1.12rem]">
                  <dt>Break-even inquiry cost</dt>
                  <dd className="font-semibold tabular-nums">{dollars(result.breakEvenInquiryCost, true)}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-3xl border border-white/12 bg-white/[0.035] p-7 sm:p-8">
              <p className="eyebrow">Expected monthly volume</p>
              <ul className="mt-4 space-y-4">
                {volume.map((v) => (
                  <li key={v.label}>
                    <p className="flex items-baseline justify-between gap-4 text-[1.08rem]">
                      <span>{v.label}</span>
                      <span className="font-semibold tabular-nums">{oneDecimal(v.value)}</span>
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
                      <div className="h-full rounded-full bg-teal-300 transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${Math.min(100, (v.value / widest) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-white/70">Figures use unrounded expected volume. Reserve room for fixed overhead and timing of collections.</p>
          </div>
        </div>

        <p className="mt-12 border-t border-white/12 pt-5 text-sm text-white/55">
          A planning tool with sample figures; set them to your own. It reads none of the firm&apos;s records. Nothing here is saved or sent.
        </p>
      </div>
    </section>
  );
}
