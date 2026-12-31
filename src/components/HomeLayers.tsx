"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CalendarDays, Check, ChevronRight, FileCheck2, House, Layers, Network } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAgenda } from "@/lib/agenda";
import { HOME_LAYERS, exploreLabel, layerDepth } from "@/lib/planner";

/**
 * "Does your home fit your plan?": a sample home drawn in four layers.
 *
 * Choosing a layer changes the question a visitor might bring to the call and
 * says what the attorney would look at. It is a drawing of a sample home, not
 * a search of anyone's property, and it reaches no conclusion.
 */

// ── A small isometric drawing kit ───────────────────────────────────────
const S = 34;
const COS = Math.cos(Math.PI / 6);
type V = [number, number, number];
const P = ([x, y, z]: V): string => `${((x - y) * COS * S).toFixed(1)},${((x + y) * 0.5 * S - z * S).toFixed(1)}`;
const poly = (points: V[]) => points.map(P).join(" ");

const LOT = { w: 8, d: 7 };
const plate = (z: number): V[] => [
  [0, 0, z],
  [LOT.w, 0, z],
  [LOT.w, LOT.d, z],
  [0, LOT.d, z],
];

interface Box {
  x: [number, number];
  y: [number, number];
  z: [number, number];
}
const BOXES: Box[] = [
  { x: [1, 4.6], y: [1.2, 4.2], z: [0, 2] }, // main house
  { x: [1.8, 4], y: [1.6, 3.6], z: [2, 3.3] }, // upper floor
  { x: [4.6, 6.8], y: [2.2, 5.2], z: [0, 1.5] }, // wing
];
const faces = (b: Box) => ({
  left: [
    [b.x[0], b.y[1], b.z[0]],
    [b.x[1], b.y[1], b.z[0]],
    [b.x[1], b.y[1], b.z[1]],
    [b.x[0], b.y[1], b.z[1]],
  ] as V[],
  right: [
    [b.x[1], b.y[0], b.z[0]],
    [b.x[1], b.y[1], b.z[0]],
    [b.x[1], b.y[1], b.z[1]],
    [b.x[1], b.y[0], b.z[1]],
  ] as V[],
  top: [
    [b.x[0], b.y[0], b.z[1]],
    [b.x[1], b.y[0], b.z[1]],
    [b.x[1], b.y[1], b.z[1]],
    [b.x[0], b.y[1], b.z[1]],
  ] as V[],
});

/** Vertical siding lines on a box's left face. */
const siding = (b: Box): [V, V][] => {
  const out: [V, V][] = [];
  for (let x = b.x[0] + 0.45; x < b.x[1] - 0.2; x += 0.45) out.push([[x, b.y[1], b.z[0] + 0.15], [x, b.y[1], b.z[1] - 0.15]]);
  return out;
};

const PALMS: [number, number][] = [
  [0.8, 0.9],
  [7.3, 1.1],
  [6.9, 6.2],
];

function Palm({ at }: { at: [number, number] }) {
  const [x, y] = at;
  const base = P([x, y, 0]).split(",").map(Number);
  const top = P([x, y, 2.5]).split(",").map(Number);
  const fronds = [-46, -28, -8, 12, 30, 48].map((dx, i) => {
    const dy = 10 + Math.abs(dx) * 0.42 + (i % 2) * 4;
    return `M${top[0]},${top[1]} Q${top[0] + dx * 0.55},${top[1] - 16} ${top[0] + dx},${top[1] + dy}`;
  });
  return (
    <g>
      <path d={`M${base[0]},${base[1]} Q${base[0] + 5},${(base[1] + top[1]) / 2} ${top[0]},${top[1]}`} stroke="#d1aa40" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {fronds.map((d) => (
        <path key={d} d={d} stroke="#8fd6cb" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      ))}
    </g>
  );
}

const ICONS: LucideIcon[] = [House, Network, FileCheck2, CalendarDays];

/** Layers move by sliding, so stacking and spreading them is one smooth motion. */
const slide = "transition-all duration-700 ease-out motion-reduce:transition-none";

/** The sample home on its four plates. The portal preview draws the same home beside a property asset. */
export function Drawing({ active, stacked }: { active: number; stacked: boolean }) {
  const corner = P([LOT.w, 0, 0]).split(",").map(Number);
  // A layer drawn at the house's own level, then slid down by its depth.
  const drop = (i: number) => ({ transform: `translateY(${(layerDepth(i, stacked) * S).toFixed(1)}px)` });
  return (
    <svg
      viewBox="-262 -112 560 512"
      role="img"
      aria-label={`A sample home drawn in four layers, ${stacked ? "stacked together" : "spread apart"}. Layer ${HOME_LAYERS[active].n}, ${HOME_LAYERS[active].name}, is highlighted.`}
      className="h-auto w-full"
    >
      <defs>
        <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="roof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f8fa0" />
          <stop offset="1" stopColor="#2a6b7c" />
        </linearGradient>
      </defs>

      {/* Ground rings */}
      <ellipse cx="18" cy="258" rx="236" ry="118" fill="none" stroke="rgba(143,214,203,0.2)" />
      <ellipse cx="18" cy="258" rx="268" ry="134" fill="none" stroke="rgba(143,214,203,0.28)" strokeDasharray="2 7" />

      {/* The four plates, drawn from the lowest up */}
      {[3, 2, 1, 0].map((i) => {
        const on = i === active;
        return (
          <polygon
            key={i}
            points={poly(plate(0))}
            className={slide}
            fill={on ? "rgba(227,197,106,0.16)" : i === 0 ? "rgba(18,48,73,0.85)" : "rgba(95,191,178,0.04)"}
            stroke={on ? "#e3c56a" : "rgba(143,214,203,0.75)"}
            strokeWidth={on ? 3 : 1.3}
            strokeLinejoin="round"
            filter={on ? "url(#glow)" : undefined}
            style={drop(i)}
          />
        );
      })}

      {/* Layer numbers down the right edge */}
      {HOME_LAYERS.map((l, i) => {
        return (
          <text
            key={l.id}
            x={corner[0] + 14}
            y={corner[1] + 5}
            fontSize="13"
            fontFamily="var(--font-inter), sans-serif"
            fontWeight="700"
            letterSpacing="1.5"
            fill={i === active ? "#e3c56a" : "rgba(143,214,203,0.6)"}
            className={slide}
            // Stacked, the four numbers would sit on top of each other: only the chosen one shows.
            style={{ ...drop(i), opacity: stacked && i !== active ? 0 : 1 }}
          >
            {HOME_LAYERS[i].n}
          </text>
        );
      })}
      <circle cx={corner[0]} cy={corner[1]} r="4.5" fill="#e3c56a" className={slide} style={drop(active)} />

      {/* Pool and terrace */}
      <polygon points={poly([[0.8, 4.9, 0.02], [3.4, 4.9, 0.02], [3.4, 6.3, 0.02], [0.8, 6.3, 0.02]])} fill="rgba(63,160,176,0.55)" stroke="#8fd6cb" strokeWidth="1" />

      {/* A palm behind the house is drawn before it, so the house stays in front. */}
      {PALMS.filter(([x, y]) => x + y < 5).map((p) => (
        <Palm key={p.join()} at={p} />
      ))}

      {/* The house */}
      {BOXES.map((b, i) => {
        const f = faces(b);
        return (
          <g key={i} strokeLinejoin="round">
            <polygon points={poly(f.left)} fill="#184a63" stroke="#8fd6cb" strokeWidth="1.2" />
            <polygon points={poly(f.right)} fill="#123a50" stroke="#8fd6cb" strokeWidth="1.2" />
            <polygon points={poly(f.top)} fill="url(#roof)" stroke="#a8e3da" strokeWidth="1.2" />
            {siding(b).map(([a, c], n) => (
              <line key={n} x1={P(a).split(",")[0]} y1={P(a).split(",")[1]} x2={P(c).split(",")[0]} y2={P(c).split(",")[1]} stroke="rgba(143,214,203,0.5)" strokeWidth="1" />
            ))}
          </g>
        );
      })}
      {/* Roof inset on the upper floor and a lit doorway on the wing */}
      <polygon points={poly([[2.15, 1.95, 3.31], [3.65, 1.95, 3.31], [3.65, 3.25, 3.31], [2.15, 3.25, 3.31]])} fill="none" stroke="rgba(168,227,218,0.7)" strokeWidth="1" />
      <polygon points={poly([[5.3, 5.2, 0], [5.9, 5.2, 0], [5.9, 5.2, 1.05], [5.3, 5.2, 1.05]])} fill="rgba(227,197,106,0.75)" stroke="#e3c56a" strokeWidth="1" />

      {PALMS.filter(([x, y]) => x + y >= 5).map((p) => (
        <Palm key={p.join()} at={p} />
      ))}
    </svg>
  );
}

export default function HomeLayers() {
  const agenda = useAgenda();
  const [active, setActive] = useState(0);
  const [textView, setTextView] = useState(false);
  const [stacked, setStacked] = useState(false);
  const next = (active + 1) % HOME_LAYERS.length;
  const layer = HOME_LAYERS[active];
  const saved = agenda.has(layer.id);

  return (
    <section className="section-navy on-dark relative overflow-hidden">
      <div className="survey-grid absolute inset-0" aria-hidden />
      <div className="container-site relative grid gap-10 pb-16 pt-14 sm:pt-16 lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:pb-24 lg:pt-20">
        <div>
          <p className="eyebrow">
            Property guide
            <span aria-hidden className="sep">/</span>
            {layer.n} of 04
          </p>
          <h1 className="display mt-5">
            Does your home fit <em>your plan?</em>
          </h1>
          <p className="lede mt-5 max-w-xl">Pick a layer to see what your attorney will need to check. This is a sample home.</p>

          <div className="mt-8" role="group" aria-label="Layers of the home">
            {HOME_LAYERS.map((l, i) => {
              const Icon = ICONS[i];
              const on = i === active;
              return (
                <button key={l.id} type="button" aria-pressed={on} onClick={() => setActive(i)} className="row w-full text-left">
                  <span className={`tile transition-colors ${on ? "!bg-gold-300 !text-navy-900" : ""}`}>
                    <Icon size={22} strokeWidth={1.7} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">
                      <span className="mr-3 tabular-nums">{l.n}</span>
                      {l.name}
                    </span>
                    <span className="row-sub">{l.short}</span>
                  </span>
                  {on ? <span className="badge-teal shrink-0">Selected</span> : <ChevronRight size={18} aria-hidden className="row-chevron shrink-0 opacity-70" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="min-w-0">
          {textView ? (
            <dl className="rounded-4xl border border-white/15 bg-white/[0.04] p-7 sm:p-9">
              {HOME_LAYERS.map((l) => (
                <div key={l.id} className="row items-start">
                  <span aria-hidden className="w-10 shrink-0 font-serif text-[1.6rem] leading-none text-gold-300">
                    {l.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <dt className="row-title">
                      {l.name}: {l.short}
                    </dt>
                    <dd className="row-sub">
                      The attorney looks at: {l.looksAt} Often missing: {l.missing}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          ) : (
            <div className="mx-auto max-w-[34rem] lg:max-w-none">
              <Drawing active={active} stacked={stacked} />
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <span className="rounded-full border border-gold-300/50 bg-gold-300/10 px-5 py-2 text-[0.78rem] font-bold uppercase tracking-[0.2em] text-gold-300">
              {layer.n}
              <span aria-hidden className="mx-2.5 opacity-70">/</span>
              {layer.name} layer active
            </span>
            <button type="button" className="link-quiet" aria-pressed={textView} onClick={() => setTextView((v) => !v)}>
              {textView ? "Show the drawing" : "Text view"}
            </button>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button type="button" className="btn-gold btn-sm" onClick={() => setActive(next)}>
              {exploreLabel(next)}
              <ArrowRight size={16} aria-hidden />
            </button>
            {!textView && (
              <button type="button" className="btn-gold-outline btn-sm" aria-pressed={stacked} onClick={() => setStacked((v) => !v)}>
                {stacked ? "Spread layers" : "Stack layers"}
                <Layers size={16} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* What this layer asks */}
      <div className="container-site relative pb-16 lg:pb-24" aria-live="polite">
        <div className="grid gap-6 rounded-4xl border border-white/15 bg-white/[0.05] p-7 sm:p-9 lg:grid-cols-[1.2fr_1fr_1fr] lg:gap-10">
          <div>
            <p className="eyebrow">The question to bring</p>
            <p className="mt-3 font-serif text-[1.9rem] leading-tight text-white">{layer.question}</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button
                type="button"
                className="btn-gold"
                aria-pressed={saved}
                disabled={!saved && agenda.full}
                onClick={() => agenda.toggle({ id: layer.id, q: layer.question, from: `Property guide · ${layer.name}` })}
              >
                {saved ? (
                  <>
                    Saved to my agenda
                    <Check size={17} aria-hidden />
                  </>
                ) : (
                  <>
                    Save this question
                    <ArrowRight size={17} aria-hidden />
                  </>
                )}
              </button>
              {agenda.ready && agenda.items.length > 0 && (
                <Link href="/tools/meeting-planner/?view=summary" className="link-quiet">
                  See my agenda ({agenda.items.length})
                </Link>
              )}
            </div>
          </div>
          <div>
            <p className="eyebrow">What the attorney looks at</p>
            <p className="mt-3 leading-relaxed text-white/80">{layer.looksAt}</p>
          </div>
          <div>
            <p className="eyebrow">What is often missing</p>
            <p className="mt-3 leading-relaxed text-white/80">{layer.missing}</p>
          </div>
        </div>
        <p className="mt-5 text-sm text-white/55">
          A drawing of a sample home. It does not search any property record and it does not tell you what your own
          documents say.
        </p>
      </div>
    </section>
  );
}
