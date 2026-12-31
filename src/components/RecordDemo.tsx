"use client";
import { useEffect, useReducer, useState } from "react";
import { ArrowRight, Check, CircleAlert, Landmark, Lock, Pause, Play, RotateCcw, Scale, ShieldCheck } from "lucide-react";
import {
  RECORD_SAMPLE,
  RECORD_START,
  actionLabel,
  canDo,
  clientCard,
  comparison,
  history,
  isRecorded,
  nextInStory,
  providerCard,
  recordReducer,
  recordSteps,
  staffCard,
} from "@/lib/record-demo";
import type { RecordActionType, StepState } from "@/lib/record-demo";
import { SITE } from "@/lib/site";

/**
 * "Has the deed been recorded?": a fictional file a visitor can work.
 *
 * On the left is what the client sees; on the right, what the office does.
 * Pressing a staff button changes the client's view only as far as the
 * evidence goes: a receipt is not a recording until an attorney has compared
 * it with the deed, and a reference that differs keeps the file open.
 */

/** How long "Play it through" rests on each step. */
const STEP_MS = 2100;

const glass = "rounded-4xl border border-white/15 bg-white/[0.05] p-6 sm:p-8";

const BAR: Record<StepState, string> = {
  done: "bg-teal-300",
  now: "bg-gold-300",
  // Stripes, so a held step is told apart by more than its colour.
  held: "bg-[repeating-linear-gradient(135deg,#fcefd6_0_7px,rgb(252_239_214/0.25)_7px_14px)]",
  later: "bg-white/15",
};
const LABEL: Record<StepState, string> = { done: "text-teal-300", now: "text-gold-300", held: "text-amber-100", later: "text-white/60" };
const SAY: Record<StepState, string> = { done: "done", now: "current step", held: "held for review", later: "not yet" };

/** One value beside another, with the characters that differ picked out. */
function Differing({ value, against }: { value: string; against: string }) {
  return (
    <>
      {value.split("").map((ch, i) =>
        ch === against[i] ? (
          <span key={i}>{ch}</span>
        ) : (
          <mark key={i} className="rounded-sm bg-amber-100 px-px font-bold text-amber-800">
            {ch}
          </mark>
        ),
      )}
    </>
  );
}

export default function RecordDemo() {
  const [state, dispatch] = useReducer(recordReducer, RECORD_START);
  const [playing, setPlaying] = useState(false);

  // "Play it through" takes one step of the story, rests, and takes the next.
  useEffect(() => {
    if (!playing) return;
    const next = nextInStory(state);
    if (!next) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => dispatch({ type: next }), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, state]);

  /** A button pressed by hand always wins over the story. */
  const act = (type: RecordActionType) => {
    setPlaying(false);
    dispatch({ type });
  };

  const steps = recordSteps(state);
  const client = clientCard(state);
  const provider = providerCard(state);
  const staff = staffCard(state);
  const compare = comparison(state);
  const lines = history(state);
  const recorded = isRecorded(state);
  const told = nextInStory(state) === null;

  const ring =
    client.tone === "done"
      ? "border-teal-300 bg-teal-300 text-navy-900"
      : client.tone === "held"
        ? "border-amber-100 text-amber-100"
        : client.tone === "review"
          ? "border-teal-300 text-teal-300"
          : "border-gold-300 text-gold-300";

  /** The three staff buttons, always in the same place; the one that fits the moment is gold. */
  const staffButtons: RecordActionType[] = ["receipt", "verify", state.mismatch ? "resolve" : "flag"];

  return (
    <section className="section-navy on-dark relative overflow-hidden">
      <div className="survey-grid absolute inset-0" aria-hidden />
      <div className="container-site relative pb-16 pt-14 sm:pt-16 lg:pb-24 lg:pt-20">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="eyebrow rise">
              Sample file
              <span aria-hidden className="sep">/</span>
              {RECORD_SAMPLE.matter}
            </p>
            <h1 className="display rise mt-5" style={{ ["--d" as string]: "60ms" }}>
              Has the deed been <em>recorded?</em>
            </h1>
            <p className="lede rise mt-5 max-w-2xl" style={{ ["--d" as string]: "120ms" }}>
              {RECORD_SAMPLE.household} <span aria-hidden className="mx-1.5">·</span> {RECORD_SAMPLE.property}. A
              fictional file you can work: press a button and see what changes for the client, and what does not.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3">
            <button
              type="button"
              className="btn-gold btn-sm"
              aria-pressed={playing}
              onClick={() => {
                if (playing) return setPlaying(false);
                if (told) dispatch({ type: "restart" });
                setPlaying(true);
              }}
            >
              {playing ? "Pause" : told ? "Play it again" : "Play it through"}
              {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            </button>
            <button type="button" className="btn-gold-outline btn-sm" onClick={() => act("restart")}>
              Restart example
              <RotateCcw size={16} aria-hidden />
            </button>
          </div>
        </div>

        {/* The four steps. Signing and submitting are behind this file; the last two are the example. */}
        <ol className="mt-10 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Where the file stands">
          {steps.map((s) => (
            <li key={s.id} aria-current={s.state === "now" ? "step" : undefined} className="min-w-0">
              <span
                aria-hidden
                className={`block h-1.5 rounded-full transition-colors duration-500 motion-reduce:transition-none ${BAR[s.state]} ${s.state === "now" ? "motion-safe:animate-pulse" : ""}`}
              />
              {/* On a phone the mark sits above the word, so four short labels fit side by side without breaking a word. */}
              <span className={`mt-2.5 flex flex-col gap-0.5 text-[0.7rem] font-semibold leading-snug transition-colors duration-500 min-[400px]:text-[0.8rem] sm:mt-3 sm:flex-row sm:items-start sm:gap-1.5 sm:text-[0.98rem] ${LABEL[s.state]}`}>
                <span aria-hidden className="block h-4 shrink-0 sm:h-auto">
                  {s.state === "done" ? "✓" : s.state === "now" ? "→" : s.state === "held" ? "!" : ""}
                </span>
                <span className="min-w-0">
                  {s.label}
                  <span className="sr-only">: {SAY[s.state]}</span>
                </span>
              </span>
            </li>
          ))}
        </ol>

        {/*
          Two columns on a wide screen: the client and the title company on the left, the office and its
          evidence on the right. On a phone the columns dissolve and the cards run client, office, evidence,
          title company, so a tap on a staff button has the client's view just above it and the evidence just below.
        */}
        <div className="mt-9 grid gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="contents lg:grid lg:content-start lg:gap-6">
            {/* What the client sees */}
            <section className={`${glass} order-1 lg:order-none`} aria-labelledby="record-client" aria-live="polite">
              <div className="flex items-start gap-5">
                <span
                  aria-hidden
                  className={`grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-full border-2 font-serif text-[1.7rem] transition-colors duration-500 ${ring}`}
                >
                  {recorded ? <Check size={30} strokeWidth={2.4} /> : client.n}
                </span>
                <div className="min-w-0">
                  <p className="eyebrow !text-[0.72rem]">Client view</p>
                  {/* Keyed so the new status rises in when the file moves. */}
                  <h2 key={client.title} id="record-client" className="rise mt-2 font-serif text-[1.9rem] leading-[1.08] text-white sm:text-[2.2rem]">
                    {client.title}
                  </h2>
                </div>
              </div>
              <p className="mt-5 text-[1.05rem] leading-relaxed text-white/85">{client.body}</p>
              <p className="mt-4 text-white/65">
                Next <span aria-hidden className="mx-1">·</span> {client.next}
              </p>
              {recorded && (
                <p className="rise mt-5 inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full bg-teal-100 px-4 py-2 text-sm font-semibold text-teal-700">
                  <ShieldCheck size={16} aria-hidden />
                  Instrument {RECORD_SAMPLE.receipt.instrument}
                  <span className="font-normal">sample number</span>
                </p>
              )}
            </section>

            {/* The separate title provider: off unless the client turns it on */}
            <section className={`${glass} order-4 lg:order-none`} aria-labelledby="record-provider">
              <p className="eyebrow !text-[0.72rem]">Separate title provider</p>
              <h2 id="record-provider" className="mt-2 font-serif text-[1.9rem] leading-[1.08] text-white sm:text-[2.2rem]">
                {provider.title}
              </h2>

              <div className="mt-5 flex items-center gap-3" aria-hidden>
                <span className="flex min-w-0 items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-2 text-[0.84rem] font-semibold text-white">
                  <Scale size={15} className="shrink-0 text-gold-300" />
                  Law firm
                </span>
                <span className="relative h-px min-w-6 flex-1">
                  <span className={`absolute inset-0 border-t transition-colors duration-500 ${state.sharing ? "border-gold-300" : "border-dashed border-white/30"}`} />
                  {state.sharing ? (
                    <span className="absolute top-1/2 -mt-1 h-2 w-2 rounded-full bg-gold-300 motion-safe:animate-travel motion-reduce:left-1/2" />
                  ) : (
                    <span className="absolute left-1/2 top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-navy-800 text-white/70 ring-1 ring-white/25">
                      <Lock size={13} />
                    </span>
                  )}
                </span>
                <span className="flex min-w-0 items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-3.5 py-2 text-[0.84rem] font-semibold text-white">
                  <Landmark size={15} className="shrink-0 text-teal-300" />
                  Title
                </span>
              </div>

              <p className="mt-5 leading-relaxed text-white/80">{provider.body}</p>
              <button type="button" className="btn-gold-outline btn-sm mt-6" aria-pressed={state.sharing} onClick={() => act(provider.action.type)}>
                {provider.action.label}
              </button>
            </section>
          </div>

          <div className="contents lg:grid lg:content-start lg:gap-6">
            {/* What the office does */}
            <section className={`${glass} order-2 lg:order-none`} aria-labelledby="record-staff">
              <p className="eyebrow !text-[0.72rem]">Staff simulation</p>
              <h2 key={staff.title} id="record-staff" className="rise mt-2 font-serif text-[1.9rem] leading-[1.08] text-white sm:text-[2.2rem]">
                {staff.title}
              </h2>
              <p className="mt-4 leading-relaxed text-white/80">{staff.body}</p>
              <div className="mt-6 grid gap-3">
                {staffButtons.map((type) => {
                  const open = canDo(state, type);
                  const lead = staff.primary === type;
                  const finished = (type === "receipt" && state.receipt !== "none") || (type === "verify" && state.verified) || (type === "flag" && state.corrected);
                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={!open}
                      onClick={() => act(type)}
                      className={`flex min-h-[3.6rem] w-full items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-left text-[1.05rem] font-semibold transition-all duration-200 ${
                        lead && open
                          ? "bg-gold-300 text-navy-900 shadow-gold hover:bg-gold-200"
                          : open
                            ? "border border-white/25 bg-white/[0.04] text-white hover:border-gold-300 hover:bg-white/10"
                            : "border border-white/10 bg-white/[0.02] text-white/45"
                      }`}
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">{actionLabel(state, type)}</span>
                      {finished ? (
                        <Check size={18} strokeWidth={2.6} aria-hidden className="shrink-0 text-teal-300" />
                      ) : open ? (
                        <ArrowRight size={18} aria-hidden className="shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* The deed beside the receipt: what the attorney's review actually compares */}
            <section className={`${glass} order-3 lg:order-none`} aria-labelledby="record-compare">
              <p className="eyebrow !text-[0.72rem]">
                Evidence
                <span aria-hidden className="sep">/</span>
                Line by line
              </p>
              <h2 id="record-compare" className="mt-2 font-serif text-[1.9rem] leading-[1.08] text-white sm:text-[2.2rem]">
                The deed beside the receipt
              </h2>
              <p
                aria-live="polite"
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-300 ${
                  compare.verdict === "match" ? "bg-teal-100 text-teal-700" : compare.verdict === "mismatch" ? "bg-amber-100 text-amber-800" : "bg-white/10 text-white/75"
                }`}
              >
                {compare.verdict === "match" ? <Check size={15} strokeWidth={3} aria-hidden className="shrink-0" /> : compare.verdict === "mismatch" ? <CircleAlert size={15} aria-hidden className="shrink-0" /> : null}
                {compare.verdict === "match"
                  ? state.verified
                    ? "All three agree. Confirmed by an attorney."
                    : "All three agree. Ready for an attorney."
                  : compare.verdict === "mismatch"
                    ? "One reference differs. The file stays open."
                    : "No receipt yet. Nothing to compare."}
              </p>

              <div className="mt-5 hidden grid-cols-[1fr_1fr_1fr_2rem] gap-x-4 border-b border-white/15 pb-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-white/55 sm:grid">
                <span />
                <span>Signed deed</span>
                <span>Receipt</span>
                <span className="sr-only">Agrees</span>
              </div>
              <dl>
                {compare.rows.map((r) => (
                  <div key={r.label} className="relative grid gap-x-4 gap-y-1.5 border-b border-white/10 py-3.5 last:border-b-0 last:pb-0 sm:grid-cols-[1fr_1fr_1fr_2rem] sm:items-center">
                    <dt className="pr-10 font-semibold text-white sm:pr-0">{r.label}</dt>
                    <dd className="tabular-nums text-white/80 [overflow-wrap:anywhere]">
                      <span className="mr-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/50 sm:hidden">Deed</span>
                      {r.deed}
                    </dd>
                    <dd className="tabular-nums text-white/80 [overflow-wrap:anywhere]">
                      <span className="mr-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/50 sm:hidden">Receipt</span>
                      {r.receipt === null ? <span className="text-white/45">Not on file</span> : r.match === false ? <Differing value={r.receipt} against={r.deed} /> : r.receipt}
                    </dd>
                    {/* On a phone the mark sits at the row's top right corner, beside the label. */}
                    <dd className="absolute right-0 top-2.5 sm:static sm:justify-self-end">
                      {r.match === null ? (
                        <span className="sr-only">Nothing to compare yet</span>
                      ) : r.match ? (
                        <span className="rise inline-grid h-8 w-8 place-items-center rounded-full bg-teal-300/15 text-teal-300">
                          <Check size={17} strokeWidth={2.6} aria-hidden />
                          <span className="sr-only">Agrees</span>
                        </span>
                      ) : (
                        <span className="rise inline-grid h-8 w-8 place-items-center rounded-full bg-amber-100 text-amber-800">
                          <CircleAlert size={17} aria-hidden />
                          <span className="sr-only">Differs</span>
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <p className="order-5 px-1 text-[0.97rem] leading-relaxed text-white/70 lg:order-none">
              No provider is connected. Withdrawing permission stops future updates in this example. Evidence already
              held by the law firm stays in its file.
            </p>
          </div>
        </div>

        {/* What happened, newest first */}
        <section className="mt-10" aria-labelledby="record-history">
          <h2 id="record-history" className="eyebrow">
            Activity history
            <span aria-hidden className="sep">/</span>
            Newest first
          </h2>
          <ol className="mt-3" reversed>
            {lines.map((l) => (
              <li key={l.n} className="rise flex gap-4 border-b border-white/15 py-4 text-[1.02rem] text-white/90">
                <span aria-hidden className="w-7 shrink-0 font-semibold tabular-nums text-gold-300">
                  {l.n}
                </span>
                <span className="min-w-0">{l.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <p className="mt-6 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-white/55">
          <span>A fictional file with sample numbers. Nothing here is saved or sent, and no title company is connected to this page.</span>
          <span>
            {SITE.city} <span aria-hidden className="mx-1.5">/</span> Florida
          </span>
        </p>
      </div>
    </section>
  );
}
