"use client";
import { useState } from "react";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import DeskFrame from "@/components/desk/DeskFrame";
import { Dialog, Title, card, cardNavy } from "@/components/portal/PortalViews";
import { Eyebrow } from "@/components/ui";
import { COHORTS, FUNNEL_STEPS, SEGMENTS, SMALL_SEGMENT, biggestDrop, cohortOf, funnel } from "@/lib/practice-desk";
import type { SegmentId } from "@/lib/practice-desk";

/**
 * "What happened after the click?": one month's inquiries, followed from a
 * started booking to an engagement.
 *
 * The figures are invented. The website records a booking that was started
 * and one that was confirmed; nobody yet records whether the call was held or
 * led to an engagement, so a real month cannot be drawn. The screen shows how
 * it would read, and how a small group is held back rather than reported.
 */

const pick = "rounded-full border px-4 py-2 text-[0.92rem] font-semibold transition-colors";
const pickOn = "border-navy-900 bg-navy-900 text-white";
const pickOff = "border-navy-900/20 bg-white text-navy-900 hover:border-navy-900/60";

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** The kept rate over the sample months, oldest first, as a line with a point for each month. */
function Trend({ segment, cohort, onPick }: { segment: SegmentId; cohort: string; onPick: (id: string) => void }) {
  const months = [...COHORTS].reverse().map((c) => ({ id: c.id, label: c.label, rate: funnel(c.id, segment).keptRate }));
  if (months.some((m) => m.rate === null)) return null;
  const rates = months.map((m) => m.rate as number);
  const low = Math.min(...rates) - 6;
  const high = Math.max(...rates) + 6;
  const W = 240;
  const H = 76;
  const x = (i: number) => 14 + (i * (W - 28)) / (months.length - 1);
  const y = (r: number) => H - 12 - ((r - low) / (high - low)) * (H - 24);
  return (
    <figure className="mt-7">
      <figcaption className="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-white/55">Kept, month by month</figcaption>
      <div className="relative mt-2" style={{ maxWidth: W }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Consultations kept: ${months.map((m) => `${m.label}, ${m.rate}%`).join("; ")}.`}>
          <polyline points={months.map((m, i) => `${x(i)},${y(m.rate as number)}`).join(" ")} fill="none" stroke="rgb(255 255 255 / 0.45)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {months.map((m, i) => (
            <circle key={m.id} cx={x(i)} cy={y(m.rate as number)} r={m.id === cohort ? 6 : 4.5} fill={m.id === cohort ? "#b8942e" : "rgb(255 255 255 / 0.75)"} stroke="#0b1a2e" strokeWidth="2" />
          ))}
        </svg>
        {/* Each point's hit area is far larger than the point: a tap anywhere near it chooses that month. */}
        <div className="absolute inset-0 flex">
          {months.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={m.id === cohort}
              aria-label={`${m.label}: ${m.rate}% kept`}
              title={`${m.label}: ${m.rate}% kept`}
              onClick={() => onPick(m.id)}
              className="group relative h-full flex-1 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-300"
            >
              <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-2 py-1 text-xs font-semibold text-navy-900 shadow-card group-hover:block group-focus-visible:block">
                {m.rate}% · {m.label.replace("Sample month", "month")}
              </span>
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}

export default function Insights() {
  const [cohort, setCohort] = useState(COHORTS[0].id);
  const [segment, setSegment] = useState<SegmentId>("all");
  const [inspect, setInspect] = useState(false);
  const current = funnel(cohort, segment);
  const index = COHORTS.findIndex((c) => c.id === cohort);
  const before = index < COHORTS.length - 1 ? funnel(COHORTS[index + 1].id, segment) : null;
  const change = current.keptRate !== null && before?.keptRate != null ? current.keptRate - before.keptRate : null;
  const drop = biggestDrop(current);
  const segmentLabel = SEGMENTS.find((s) => s.id === segment)?.label ?? "";

  return (
    <DeskFrame
      current="insights"
      banner={
        <>
          <strong className="font-semibold">Sample.</strong> Invented figures. The site does not yet record whether a booked call was held or led to an engagement, so no real month is shown here.
        </>
      }
    >
      <Title eyebrow={["Synthetic monthly cohort", "No live analytics"]}>
        What happened <em>after the click?</em>
      </Title>

      {/* One row of filters above everything they change. */}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Month">
          {COHORTS.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === cohort} onClick={() => setCohort(c.id)} className={`${pick} ${c.id === cohort ? pickOn : pickOff}`}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Topic">
          {SEGMENTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === segment} onClick={() => setSegment(s.id)} className={`${pick} ${s.id === segment ? pickOn : pickOff}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className={card} aria-labelledby="funnel-title">
          <Eyebrow parts={["Funnel"]} className="!text-[0.72rem]" />
          <h2 id="funnel-title" className="sr-only">
            Funnel: {cohortOf(cohort).label}, {segmentLabel}
          </h2>
          <ol className="mt-4 space-y-6" aria-live="polite">
            {current.steps.map((s) => (
              <li key={s.label} className="group relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-gold-500 focus-visible:ring-offset-4" tabIndex={0}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[1.12rem] font-semibold text-navy-900">{s.label}</span>
                  <span className="text-[1.12rem] tabular-nums text-navy-900">{s.count === null ? <span className="text-[0.95rem] text-ink-500">Fewer than {SMALL_SEGMENT}</span> : s.count}</span>
                </div>
                {/* A thin bar on a track of the same gold: the fill is the share of those who started. */}
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-gold-100">
                  {s.share === null ? (
                    <div className="h-full w-full bg-[repeating-linear-gradient(135deg,rgb(8_21_39/0.14)_0_6px,transparent_6px_12px)]" />
                  ) : (
                    <div className="h-full rounded-r-[4px] bg-gold-500 transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${Math.max(s.share * 100, 1.5)}%` }} />
                  )}
                </div>
                {/* The second figure lives here, on hover or focus, and in the table behind "Inspect the cohort". */}
                <p className="pointer-events-none absolute right-0 top-[3.6rem] z-10 hidden rounded-lg bg-navy-900 px-3 py-1.5 text-sm text-white shadow-card group-hover:block group-focus-visible:block">
                  {s.share === null ? (
                    "Held back: the group is too small to report"
                  ) : (
                    <>
                      <strong className="font-semibold">{percent(s.share)}</strong> of those who started
                      {s.kept !== null && (
                        <>
                          {" · "}
                          <strong className="font-semibold">{percent(s.kept)}</strong> of the step before
                        </>
                      )}
                    </>
                  )}
                </p>
              </li>
            ))}
          </ol>
          {/* The one thing the bars are saying, in words. */}
          <p className="mt-7 border-t border-navy-900/10 pt-5 text-[0.97rem] leading-relaxed text-ink-500" aria-live="polite">
            {drop ? (
              <>
                <strong className="font-semibold text-navy-900">Largest loss:</strong> {drop.lost} did not go from “{drop.from.toLowerCase()}” to “{drop.to.toLowerCase()}”.
              </>
            ) : (
              <>Some figures for this topic are held back, so its losses are not compared.</>
            )}
          </p>
        </section>

        <section className={cardNavy} aria-labelledby="kept-title" aria-live="polite">
          <Eyebrow parts={["Consultations kept"]} className="!text-[0.72rem]" />
          <h2 id="kept-title" className="sr-only">
            Consultations kept
          </h2>
          {current.keptRate === null ? (
            <p className="mt-3 font-serif text-[2.6rem] leading-[1.05] sm:text-[3rem]">Held back</p>
          ) : (
            <p className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
              <span key={`${cohort}-${segment}`} className="rise font-serif text-[4.2rem] leading-none tabular-nums sm:text-[4.8rem]">
                {current.keptRate}%
              </span>
              {change !== null && change !== 0 && (
                <span className="mb-2 inline-flex items-center gap-1.5 text-[0.97rem] text-white/75">
                  {change > 0 ? <TrendingUp size={17} aria-hidden /> : <TrendingDown size={17} aria-hidden />}
                  {change > 0 ? "Up" : "Down"} {Math.abs(change)} {Math.abs(change) === 1 ? "point" : "points"} on the month before
                </span>
              )}
            </p>
          )}
          <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-white/80">{current.sentence}</p>
          <Trend segment={segment} cohort={cohort} onPick={setCohort} />
          <button type="button" className="btn-gold mt-7" onClick={() => setInspect(true)}>
            Inspect the cohort
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>
      </div>

      <p className="notice-teal mt-5 lg:mt-6">Sample only · Suppress small segments and keep client identifiers outside advertising tools.</p>

      {inspect && (
        <Dialog title={`${cohortOf(cohort).label}, by topic`} onClose={() => setInspect(false)}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Invented figures · A group under {SMALL_SEGMENT} is not shown</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[30rem] border-collapse text-left text-[0.97rem]">
              <thead>
                <tr className="border-b border-navy-900/15 text-xs font-bold uppercase tracking-[0.12em] text-ink-500">
                  <th scope="col" className="py-2.5 pr-3 font-bold">
                    Topic
                  </th>
                  {FUNNEL_STEPS.map((s) => (
                    <th key={s} scope="col" className="px-2 py-2.5 text-right font-bold">
                      {s.replace(" booking", "")}
                    </th>
                  ))}
                  <th scope="col" className="py-2.5 pl-2 text-right font-bold">
                    Kept
                  </th>
                </tr>
              </thead>
              <tbody>
                {SEGMENTS.map((seg) => {
                  const f = funnel(cohort, seg.id);
                  return (
                    <tr key={seg.id} className={`border-b border-navy-900/10 ${seg.id === segment ? "bg-gold-100/60" : ""}`}>
                      <th scope="row" className="py-3 pr-3 font-semibold text-navy-900">
                        {seg.label}
                      </th>
                      {f.steps.map((s) => (
                        <td key={s.label} className="px-2 py-3 text-right tabular-nums text-ink-900">
                          {s.count === null ? <span className="text-ink-500">&lt;{SMALL_SEGMENT}</span> : s.count}
                        </td>
                      ))}
                      <td className="py-3 pl-2 text-right tabular-nums text-ink-900">{f.keptRate === null ? <span className="text-ink-500">Held</span> : `${f.keptRate}%`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {drop && (
            <p className="notice-amber mt-5 text-[0.97rem]">
              <strong className="font-semibold">Largest loss, {segmentLabel.toLowerCase()}:</strong> {drop.lost} did not go from “{drop.from.toLowerCase()}” to “{drop.to.toLowerCase()}”.
            </p>
          )}
          <p className="mt-4 text-sm leading-relaxed text-ink-500">Counts only. No name, phone number, email address or matter reference belongs in a report like this, or in any advertising tool.</p>
          <button type="button" className="btn-ghost mt-7" onClick={() => setInspect(false)}>
            Close
          </button>
        </Dialog>
      )}
    </DeskFrame>
  );
}
