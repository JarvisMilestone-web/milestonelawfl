"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Dispatch, ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronRight,
  CloudUpload,
  FileText,
  GitCompareArrows,
  HandHeart,
  History,
  IdCard,
  List,
  LoaderCircle,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Minus,
  Network,
  PenLine,
  Phone,
  RotateCcw,
  ScrollText,
  Shield,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Eyebrow } from "@/components/ui";
import { fee, price } from "@/lib/fees";
import {
  DRAFT,
  DRAFT_NOTES,
  ENGAGEMENT_STEPS,
  OFFICE_MESSAGE,
  REPLIES,
  ROLES,
  SAMPLE,
  SCOPE_ROWS,
  SIGNING_CHECKS,
  SIGNING_PREFERENCES,
  SUCCESSOR_ASK,
  activity,
  deedHistory,
  keptQuestions,
  nextStep,
  progressOf,
  roleOf,
  stages,
} from "@/lib/portal-sample";
import type { PortalAction, PortalState, ViewId } from "@/lib/portal-sample";
import { SITE } from "@/lib/site";

/**
 * The screens of the client portal preview. Each one draws the sample matter
 * as it stands and offers the next thing a client would do. None has a field
 * to type in or a file to choose.
 */

export interface ViewProps {
  state: PortalState;
  dispatch: Dispatch<PortalAction>;
  go: (view: ViewId) => void;
}

// ---- shared pieces ----------------------------------------------------------

export function Title({ eyebrow, children }: { eyebrow: string[]; children: ReactNode }) {
  return (
    <header className="rise">
      <Eyebrow parts={eyebrow} />
      <h1
        id="portal-title"
        tabIndex={-1}
        className="mt-3 font-serif text-[2.5rem] leading-[1.04] tracking-[-0.01em] text-navy-900 outline-none sm:text-[3.2rem] [&_em]:italic [&_em]:text-gold-700"
      >
        {children}
      </h1>
    </header>
  );
}

export const card = "panel p-6 sm:p-8";
export const cardNavy = "panel-navy p-6 sm:p-8";
export const grid = "mt-7 grid gap-5 lg:grid-cols-2 lg:gap-6";

/**
 * Where a row's badge sits. Beside the text when the row is wide enough;
 * under it on a phone and in the narrow two-column layout, where a badge at
 * the side would squeeze the text to a word a line.
 */
export const BADGE_BESIDE = "hidden sm:inline-flex lg:hidden xl:inline-flex";
export const BADGE_UNDER = "mt-2 inline-flex sm:hidden lg:inline-flex xl:hidden";

export function CardTitle({ eyebrow, children, id }: { eyebrow: string[]; children: ReactNode; id?: string }) {
  return (
    <>
      <Eyebrow parts={eyebrow} className="!text-[0.72rem]" />
      <h2 id={id} className="mt-2.5 font-serif text-[1.9rem] leading-[1.08] sm:text-[2.2rem]">
        {children}
      </h2>
    </>
  );
}

export function Row({
  icon: Icon,
  title,
  sub,
  onClick,
  right,
  pressed,
}: {
  icon: LucideIcon;
  title: string;
  sub: string;
  onClick?: () => void;
  right?: ReactNode;
  pressed?: boolean;
}) {
  const inner = (
    <>
      <span aria-hidden className="tile">
        <Icon size={20} strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="row-title">{title}</span>
        <span className="row-sub">{sub}</span>
      </span>
      {right ?? (onClick && <ChevronRight size={18} aria-hidden className="row-chevron shrink-0 opacity-60" />)}
    </>
  );
  return onClick ? (
    <button type="button" className="row w-full !py-4 text-left" onClick={onClick} aria-pressed={pressed}>
      {inner}
    </button>
  ) : (
    <div className="row !py-4">{inner}</div>
  );
}

export function Steps({ lines, dark }: { lines: { title: string; sub: string; state: "done" | "now" | "later" }[]; dark?: boolean }) {
  return (
    <ol className={`relative mt-6 space-y-5 border-l pl-6 ${dark ? "border-gold-300/35" : "border-gold-500/45"}`}>
      {lines.map((l, i) => (
        <li key={`${l.title}-${i}`} className="relative" aria-current={l.state === "now" ? "step" : undefined}>
          <span
            aria-hidden
            className={`absolute -left-[1.83rem] top-1.5 h-2.5 w-2.5 rounded-full ${
              l.state === "later" ? (dark ? "bg-white/30" : "bg-navy-900/20") : dark ? "bg-gold-300" : "bg-gold-500"
            } ${l.state === "now" ? (dark ? "ring-4 ring-gold-300/25" : "ring-4 ring-gold-500/20") : ""}`}
          />
          <span className={`block font-semibold ${l.state === "later" ? "opacity-60" : ""}`}>{l.title}</span>
          <span className={`block text-[0.93rem] ${dark ? "text-white/65" : "text-ink-500"}`}>{l.sub}</span>
        </li>
      ))}
    </ol>
  );
}

/** A row that opens to say more. */
export function Fold({ icon: Icon, title, sub, children, open, onToggle }: { icon: LucideIcon; title: string; sub: string; children: ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-t border-navy-900/10 first:border-t-0">
      <button type="button" className="row w-full !py-4 text-left" aria-expanded={open} onClick={onToggle}>
        <span aria-hidden className="tile">
          <Icon size={20} strokeWidth={1.7} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <ChevronRight size={18} aria-hidden className={`shrink-0 text-ink-400 transition-transform ${open ? "rotate-90" : ""}`} />
      </button>
      {open && <div className="rise pb-4 pl-[4.25rem] pr-2 text-[0.97rem] leading-relaxed text-ink-700">{children}</div>}
    </div>
  );
}

/** A small dialog that keeps the keyboard inside it and gives focus back when it closes. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(box.current?.querySelectorAll<HTMLElement>("button, a[href], [tabindex='0']") ?? []);
    focusable()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab") return;
      const all = focusable();
      if (all.length === 0) return;
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      before?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/60 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} className="rise max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="sticky top-0 flex items-center justify-between gap-4 border-b border-navy-900/10 bg-white/95 px-6 py-4 backdrop-blur sm:px-8">
          <p className="font-semibold text-navy-900">{title}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full text-ink-500 transition-colors hover:bg-navy-900/5 hover:text-navy-900">
            <X size={19} aria-hidden />
          </button>
        </div>
        <div className="px-6 py-6 sm:px-8 sm:py-7">{children}</div>
      </div>
    </div>
  );
}

// ---- the engagement (Fees & receipts) -----------------------------------------

export function EngagementView({ state, dispatch, go }: ViewProps) {
  const f = fee(SAMPLE.feeId);
  const [open, setOpen] = useState<string | null>(null);
  const [letter, setLetter] = useState(false);
  const detail: Record<string, ReactNode> = {
    documents: f.includes ? (
      <ul className="list-disc space-y-1 pl-5">
        {f.includes.map((d) => (
          <li key={d}>{d}</li>
        ))}
      </ul>
    ) : (
      "The letter lists each document."
    ),
    signing: "The office arranges the appointment after you approve the final draft.",
    outside: "Each of these is quoted separately, in writing, before any work starts.",
  };
  const steps = ENGAGEMENT_STEPS.map((s, i) => ({
    title: `${s.n}  ${s.title}`,
    sub: i === 0 ? (state.accepted ? "Complete" : "Current step") : i === 1 ? (state.accepted ? "Complete" : s.sub) : state.accepted ? "Nothing is due in this sample" : s.sub,
    state: (state.accepted ? (i < 2 ? "done" : "now") : i === 0 ? "now" : "later") as "done" | "now" | "later",
  }));

  return (
    <>
      <Title eyebrow={state.accepted ? ["Fees & receipts", `Sample matter ${SAMPLE.matter.number}`] : ["Review before accepting"]}>
        Your <em>engagement.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-labelledby="scope-title">
          <CardTitle eyebrow={["Proposed scope", "Example"]} id="scope-title">
            {f.name}
          </CardTitle>
          <p className="mt-1 text-ink-500">{f.line}</p>
          <div className="mt-3">
            {SCOPE_ROWS.map((r) => (
              <div key={r.id} className="border-t border-navy-900/10 first:border-t-0">
                <button type="button" className="row w-full !py-4 text-left" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
                  <span aria-hidden className="tile">
                    {r.inside ? <Check size={20} strokeWidth={2} /> : <Minus size={20} strokeWidth={2} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{r.title}</span>
                    <span className="row-sub">{r.sub}</span>
                  </span>
                  <ChevronRight size={18} aria-hidden className={`shrink-0 text-ink-400 transition-transform ${open === r.id ? "rotate-90" : ""}`} />
                </button>
                {open === r.id && <div className="pb-4 pl-[4.25rem] pr-2 text-[0.97rem] leading-relaxed text-ink-700">{detail[r.id]}</div>}
              </div>
            ))}
          </div>
          <p className="notice-teal mt-4 text-[0.97rem]">
            {state.accepted ? (
              <>
                Questions?{" "}
                <button type="button" className="font-semibold underline underline-offset-4" onClick={() => go("messages")}>
                  Send the lawyer a private message.
                </button>
              </>
            ) : (
              <>Questions before you accept? Call {SITE.phones.broward.display}.</>
            )}
          </p>
          <button type="button" className="btn-gold mt-6" onClick={() => setLetter(true)}>
            Read engagement letter
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        <section className={cardNavy} aria-labelledby="fee-title">
          <Eyebrow parts={["Legal fee", "Example"]} className="!text-[0.72rem]" />
          <p id="fee-title" className="mt-3 font-serif text-[3.2rem] leading-none sm:text-[3.8rem]">
            {price(f)}
          </p>
          <p className="mt-4 text-white/75">
            {state.accepted ? "Accepted in this sample. No payment has been asked for or taken." : "Review the payment schedule and terms before signing."}
          </p>
          <Steps lines={steps} dark />
          {state.accepted && (
            <p className="mt-7 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-gold-300">
              <Check size={15} strokeWidth={3} aria-hidden />
              Engagement accepted
            </p>
          )}
        </section>
      </div>

      {letter && (
        <Dialog title="Sample engagement letter" onClose={() => setLetter(false)}>
          <div className="font-serif text-[1.08rem] leading-relaxed text-ink-900">
            <p className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Sample only · Fictional client</p>
            <p className="mt-4 text-[1.7rem] leading-tight text-navy-900">Dear {SAMPLE.client.first},</p>
            <p className="mt-4">
              This letter sets out what the firm would do for you, what it would not, and the fee. Please read it before
              you accept.
            </p>
            <p className="mt-5 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-navy-900">What is included</p>
            <p className="mt-2">
              {f.name}, for one person{f.includes ? ":" : "."}
            </p>
            {f.includes && (
              <ul className="mt-2 list-disc space-y-1 pl-6">
                {f.includes.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
            <p className="mt-5 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-navy-900">What is not included</p>
            <p className="mt-2">Deed work, title costs and estate tax planning. Each is quoted separately, in writing, before any work starts.</p>
            <p className="mt-5 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-navy-900">The fee</p>
            <p className="mt-2">A flat fee of {price(f)}, as published on the firm&apos;s fees page.</p>
            <p className="mt-6 border-t border-navy-900/15 pt-4 font-sans text-sm text-ink-500">
              Fictional wording, for this preview. A real engagement letter is written for one client and signed by
              both sides.
            </p>
          </div>
          <div className="mt-7 flex flex-wrap gap-3">
            {state.accepted ? (
              <p className="badge-teal">
                <Check size={15} strokeWidth={3} aria-hidden className="mr-1.5" />
                Accepted in this sample
              </p>
            ) : (
              <button
                type="button"
                className="btn-gold"
                onClick={() => {
                  dispatch({ type: "accept" });
                  setLetter(false);
                  go("overview");
                }}
              >
                Accept in this sample
                <ArrowRight size={17} aria-hidden />
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={() => setLetter(false)}>
              Close
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

// ---- overview -----------------------------------------------------------------

export function OverviewView({ state, go }: ViewProps) {
  const step = nextStep(state);
  const [greeting, setGreeting] = useState("Good morning");
  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Welcome back");
  }, []);
  const lines = activity(state).slice(0, 3);
  const uploads = state.deed === "requested" ? 1 : 2;

  return (
    <>
      {/* On a phone the overview is one thing to do; on a wider screen it greets the client. */}
      <Title eyebrow={[SAMPLE.matter.kind, `Sample matter ${SAMPLE.matter.number}`]}>
        <span className="lg:hidden">
          One thing <em>to do.</em>
        </span>
        <span className="hidden lg:inline">
          {greeting}, <em>{SAMPLE.client.first}.</em>
        </span>
      </Title>
      <div className="mt-7 grid gap-5 lg:grid-cols-[1.35fr_1fr] lg:gap-6">
        <section className={cardNavy} aria-labelledby="next-title">
          <CardTitle eyebrow={[step.yours ? "Your next step" : "With the office"]} id="next-title">
            {step.title}
          </CardTitle>
          <p className="mt-4 max-w-md text-white/75">{step.body}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" className="btn-gold" onClick={() => go(step.view)}>
              {step.action}
              <ArrowRight size={17} aria-hidden />
            </button>
            <button type="button" className="btn-gold-outline" onClick={() => go("help")}>
              I need help
              <ArrowRight size={17} aria-hidden />
            </button>
          </div>
          <p className="mt-6 text-sm text-white/60">Only the law firm can see this matter.</p>
        </section>

        {/* On a phone, the three things a client reaches for most sit right under the next step. */}
        <section className={`${card} !py-3 lg:hidden`} aria-label="Shortcuts">
          <Row icon={MessageSquare} title="Ask the team" sub="Open a private message" onClick={() => go("messages")} />
          <Row icon={History} title="See past versions" sub={`${uploads} ${uploads === 1 ? "upload" : "uploads"} received`} onClick={() => go("documents")} />
          <Row icon={Lock} title="Manage access" sub={state.title === "allowed" ? "One Title request allowed" : "No Title sharing"} onClick={() => go("connections")} />
        </section>

        <section className={card} aria-labelledby="progress-title">
          <CardTitle eyebrow={["Your progress"]} id="progress-title">
            Planning &amp; review
          </CardTitle>
          <div
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-navy-900/10"
            role="progressbar"
            aria-label="Matter progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressOf(state) * 100)}
          >
            <div className="h-full rounded-full bg-gold-500 transition-[width] duration-700 ease-out" style={{ width: `${progressOf(state) * 100}%` }} />
          </div>
          <Steps lines={stages(state).map((s) => ({ title: s.title, sub: s.status, state: s.state }))} />
        </section>

        <section className={card} aria-labelledby="activity-title">
          <Eyebrow parts={["Latest activity"]} className="!text-[0.72rem]" />
          <h2 id="activity-title" className="sr-only">
            Latest activity
          </h2>
          <div className="mt-1">
            {lines.map((l) => (
              <Row key={l.id} icon={l.view === "messages" ? Mail : FileText} title={l.title} sub={l.sub} onClick={() => go(l.view)} />
            ))}
          </div>
        </section>

        <section className={card} aria-labelledby="upcoming-title">
          <CardTitle eyebrow={["Upcoming"]} id="upcoming-title">
            {state.preference ? "Signing day" : "Planning conversation"}
          </CardTitle>
          <p className="mt-3 text-ink-500">{state.preference ? "Your preference is with the office. Wait for a confirmed time." : "Confirm a meeting after review."}</p>
          <button type="button" className="btn-ghost mt-6" onClick={() => go("meetings")}>
            Meeting options
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        {/* What a matter can hold later on: the home's recording, a trust's funding and the years after signing. */}
        <section className={`${card} lg:col-span-2`} aria-labelledby="later-title">
          <CardTitle eyebrow={["Later in a matter", "Examples"]} id="later-title">
            After signing
          </CardTitle>
          <div className="mt-3 xl:grid xl:grid-cols-3 xl:gap-x-8 xl:[&>*]:!border-t-0">
            <Row
              icon={state.record === "differs" ? TriangleAlert : GitCompareArrows}
              title="One home, two timelines"
              sub={state.record === "verified" ? "Recording confirmed" : state.record === "differs" ? "A record needs review" : "Legal work beside the closing"}
              onClick={() => go(state.record === "differs" ? "record" : "timelines")}
            />
            <Row icon={Shield} title="What still needs attention?" sub="A trust's assets, one by one" onClick={() => go("funding")} />
            <Row icon={CalendarClock} title="A year in review" sub="Has anything changed?" onClick={() => go("checkin")} />
          </div>
        </section>
      </div>
    </>
  );
}

// ---- documents ----------------------------------------------------------------

export function DocumentsView({ state, dispatch, go }: ViewProps) {
  return (
    <>
      <Title eyebrow={["Secure requests", `Matter ${SAMPLE.matter.number}`]}>
        Your <em>documents.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-labelledby="request-title">
          <CardTitle eyebrow={["Requested by the law firm"]} id="request-title">
            Current deed · All pages
          </CardTitle>
          <div aria-live="polite">
            {state.deed === "requested" && (
              <>
                <div className="mt-5 rounded-2xl border-2 border-dashed border-navy-900/25 bg-ivory-50 px-6 py-9 text-center">
                  <CloudUpload size={34} strokeWidth={1.4} aria-hidden className="mx-auto text-navy-900" />
                  <p className="mt-3 font-serif text-[1.6rem] leading-tight text-navy-900">Add a complete PDF</p>
                  <p className="mx-auto mt-1.5 max-w-xs text-[0.93rem] text-ink-500">
                    In this preview no file is chosen or read. A sample file stands in for yours.
                  </p>
                  <button type="button" className="btn-navy btn-sm mt-5" onClick={() => dispatch({ type: "send-deed" })}>
                    Use the sample PDF
                    <ArrowRight size={16} aria-hidden />
                  </button>
                </div>
                <p className="notice-amber mt-4 text-[0.97rem]">First copy was missing page 2. Please replace it.</p>
              </>
            )}
            {state.deed === "received" && (
              <div className="mt-5 rounded-2xl border border-navy-900/15 bg-ivory-50 px-6 py-8 text-center">
                <LoaderCircle size={32} strokeWidth={1.6} aria-hidden className="mx-auto animate-spin text-gold-600 motion-reduce:animate-none" />
                <p className="mt-3 font-serif text-[1.6rem] leading-tight text-navy-900">Copy 2 received</p>
                <p className="mt-1.5 text-[0.93rem] text-ink-500">sample-deed.pdf · 4 pages · The team is checking that every page is there.</p>
              </div>
            )}
            {state.deed === "reviewed" && (
              <>
                <div className="mt-5 rounded-2xl border border-teal-700/25 bg-teal-100/60 px-6 py-8 text-center">
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-teal-700 text-white">
                    <Check size={24} strokeWidth={2.4} aria-hidden />
                  </span>
                  <p className="mt-3 font-serif text-[1.6rem] leading-tight text-navy-900">All pages present</p>
                  <p className="mt-1.5 text-[0.93rem] text-ink-700">sample-deed.pdf · 4 pages · Nothing more is needed from you.</p>
                </div>
                <button type="button" className="btn-gold mt-5" onClick={() => go("review")}>
                  Read the attorney&apos;s notes
                  <ArrowRight size={17} aria-hidden />
                </button>
              </>
            )}
          </div>
        </section>

        <section className={cardNavy} aria-labelledby="history-title">
          <Eyebrow parts={["Document history"]} className="!text-[0.72rem]" />
          <h2 id="history-title" className="sr-only">
            Document history
          </h2>
          <Steps lines={deedHistory(state)} dark />
          <button type="button" className="btn-gold-outline mt-8" onClick={() => go("help")}>
            Ask for help
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>
      </div>
    </>
  );
}

// ---- plan review: the notes, and the people ----------------------------------

export function ReviewView({ state, dispatch, go }: ViewProps) {
  const [tab, setTab] = useState<"notes" | "people">(state.notesDone && !state.peopleSeen ? "people" : "notes");
  const openPeople = () => {
    setTab("people");
    dispatch({ type: "role", id: state.role });
  };
  // Arriving straight on the people tab counts as having looked at them.
  useEffect(() => {
    if (tab === "people" && !state.peopleSeen) dispatch({ type: "role", id: state.role });
  }, [tab, state.peopleSeen, state.role, dispatch]);

  if (state.deed !== "reviewed") {
    return (
      <>
        <Title eyebrow={["Plan review", "Not ready yet"]}>
          Read <em>together.</em>
        </Title>
        <section className={`${card} mt-7 max-w-2xl`}>
          <p className="font-serif text-[1.7rem] leading-tight text-navy-900">Your draft comes after the records.</p>
          <p className="mt-3 text-ink-700">The attorney reviews the deed first. Once the team has a complete copy, the notes on your draft open here.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="btn-gold" onClick={() => go("documents")}>
              Open the request
              <ArrowRight size={17} aria-hidden />
            </button>
            <button type="button" className="btn-ghost" onClick={() => go("funding")}>
              See the funding review
            </button>
          </div>
        </section>
      </>
    );
  }

  const tabs = (
    <div className="mt-6 inline-flex max-w-full flex-wrap rounded-3xl border border-navy-900/20 bg-white p-1 sm:rounded-full" role="group" aria-label="Plan review">
      <button type="button" aria-pressed={tab === "notes"} onClick={() => setTab("notes")} className={`rounded-full px-5 py-2.5 text-[0.95rem] font-semibold transition-colors ${tab === "notes" ? "bg-navy-900 text-white" : "text-navy-900 hover:bg-navy-900/5"}`}>
        The draft
      </button>
      <button type="button" aria-pressed={tab === "people"} onClick={openPeople} className={`rounded-full px-5 py-2.5 text-[0.95rem] font-semibold transition-colors ${tab === "people" ? "bg-navy-900 text-white" : "text-navy-900 hover:bg-navy-900/5"}`}>
        The people
      </button>
      <button type="button" onClick={() => go("funding")} className="rounded-full px-5 py-2.5 text-[0.95rem] font-semibold text-navy-900 transition-colors hover:bg-navy-900/5">
        Funding
      </button>
    </div>
  );

  if (tab === "people") return <PeoplePanel state={state} dispatch={dispatch} go={go} tabs={tabs} />;

  const note = DRAFT_NOTES[state.note];
  const kept = state.kept.includes(`note-${note.id}`);
  const marked = state.revisions.includes(note.id);
  return (
    <>
      <Title eyebrow={["Illustrative excerpt", `Version ${DRAFT.version}`]}>
        Read <em>together.</em>
      </Title>
      {tabs}
      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className="rounded-xl border border-navy-900/10 bg-white p-7 shadow-card sm:p-9" aria-label="The draft">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-ink-500">
            Sample only <span aria-hidden className="mx-1.5">/</span> Page {DRAFT.page} of {DRAFT.pages}
          </p>
          <p className="mt-6 font-serif text-[1.75rem] leading-tight text-navy-900">{note.heading}</p>
          <div className="mt-4 space-y-4 font-serif text-[1.12rem] leading-relaxed text-ink-900">
            {note.lines.map((l) =>
              l.marked ? (
                <p key={l.text}>
                  <mark className="rounded-sm bg-gold-200/80 box-decoration-clone px-1 py-0.5 text-ink-900">{l.text}</mark>
                </p>
              ) : (
                <p key={l.text}>{l.text}</p>
              ),
            )}
          </div>
          <p className="mt-7 border-t border-navy-900/15 pt-3 text-[0.82rem] text-ink-500">Fictional wording · For discussion only</p>
          <div className="mt-5 flex items-center gap-2" role="group" aria-label="Notes on this draft">
            {DRAFT_NOTES.map((n, i) => (
              <button
                key={n.id}
                type="button"
                aria-label={`Note ${i + 1}: ${n.heading}`}
                aria-pressed={i === state.note}
                onClick={() => dispatch({ type: "note", index: i })}
                className={`h-2.5 rounded-full transition-all ${i === state.note ? "w-8 bg-gold-500" : "w-2.5 bg-navy-900/20 hover:bg-navy-900/40"}`}
              />
            ))}
          </div>
        </section>

        <section className={cardNavy} aria-labelledby="note-title" aria-live="polite">
          <CardTitle eyebrow={["Attorney note", `Paragraph ${note.paragraph}`]} id="note-title">
            {note.title}
          </CardTitle>
          <p className="mt-4 text-white/75">{note.body}</p>
          <div className="mt-4">
            <Row
              icon={Bookmark}
              title={kept ? "Kept for the meeting" : "Keep for the meeting"}
              sub={kept ? note.question : "Add a question to your private list"}
              onClick={() => dispatch({ type: "keep", id: `note-${note.id}` })}
              pressed={kept}
              right={kept ? <Check size={18} strokeWidth={3} aria-hidden className="shrink-0 text-gold-300" /> : undefined}
            />
            <Row
              icon={PenLine}
              title={marked ? "Marked for a revision" : "Ask for a revision"}
              sub={marked ? "The attorney will see this passage is marked" : "Mark this passage for the attorney"}
              onClick={() => dispatch({ type: "revise", id: note.id })}
              pressed={marked}
              right={marked ? <Check size={18} strokeWidth={3} aria-hidden className="shrink-0 text-gold-300" /> : undefined}
            />
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <button type="button" className="btn-gold" onClick={() => dispatch({ type: "next-note" })}>
              Next note
              <ArrowRight size={17} aria-hidden />
            </button>
            <p className="text-sm text-white/65">
              Note {state.note + 1} of {DRAFT_NOTES.length}
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

function PeoplePanel({ state, dispatch, go, tabs }: ViewProps & { tabs: ReactNode }) {
  const role = roleOf(state.role);
  const [list, setList] = useState(false);
  const flagged = state.kept.includes(`role-${role.id}`);
  return (
    <>
      <Title eyebrow={["Illustrative family", "Role review"]}>
        People in <em>your plan.</em>
      </Title>
      {tabs}
      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className={card} aria-label="Who is named">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Role">
            {ROLES.map((r) => (
              <button key={r.id} type="button" className="chip !px-4 !py-2 !text-[0.9rem]" aria-pressed={r.id === role.id} onClick={() => dispatch({ type: "role", id: r.id })}>
                {r.label}
              </button>
            ))}
          </div>

          {list ? (
            <ul className="mt-6">
              <li className="row !py-4">
                <span aria-hidden className="tile"><Users size={20} strokeWidth={1.6} /></span>
                <span className="flex-1"><span className="row-title">{role.primary}</span><span className="row-sub">Primary · acts first</span></span>
              </li>
              <li className="row !py-4">
                <span aria-hidden className="tile"><Users size={20} strokeWidth={1.6} /></span>
                <span className="flex-1"><span className="row-title">{role.backup}</span><span className="row-sub">Backup · acts only if {role.primary} cannot</span></span>
              </li>
            </ul>
          ) : (
            <div className="mt-8" role="img" aria-label={`${SAMPLE.client.name} names ${role.primary} first and ${role.backup} as backup for ${role.label.toLowerCase()} decisions`}>
              <div className="flex flex-col items-center">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-navy-900 font-serif text-[1.5rem] text-white">{SAMPLE.client.initials}</span>
                <p className="mt-2 font-serif text-[1.35rem] text-navy-900">{SAMPLE.client.name}</p>
              </div>
              <div aria-hidden className="mx-auto h-7 w-px bg-gold-500" />
              <div aria-hidden className="mx-auto h-px w-1/2 bg-gold-500" />
              {/* Each name is centred under the end of its own branch. */}
              <div className="mx-auto grid w-1/2 grid-cols-2">
                <div className="flex flex-col items-start">
                  <div aria-hidden className="h-7 w-px bg-gold-500" />
                  <div className="-translate-x-1/2 pt-1 text-center">
                    <p className="font-serif text-[1.35rem] text-navy-900">{role.primary}</p>
                    <p className="badge-teal mt-1.5 !px-3 !py-1 !text-xs">Primary</p>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <div aria-hidden className="h-7 w-px bg-gold-500" />
                  <div className="translate-x-1/2 pt-1 text-center">
                    <p className="font-serif text-[1.35rem] text-navy-900">{role.backup}</p>
                    <p className="mt-1.5 inline-flex rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-gold-700">Backup</p>
                  </div>
                </div>
              </div>
            </div>
          )}
          <p className="notice-teal mt-7 text-[0.95rem]">Source · {role.source}</p>
        </section>

        <section className={cardNavy} aria-labelledby="decision-title" aria-live="polite">
          <CardTitle eyebrow={["Proposed decision"]} id="decision-title">
            {role.title}
          </CardTitle>
          <p className="mt-4 text-white/75">{role.body}</p>
          <button type="button" className="btn-gold mt-7" aria-pressed={flagged} onClick={() => dispatch({ type: "keep", id: `role-${role.id}` })}>
            {flagged ? "Flagged for discussion" : "Flag for discussion"}
            {flagged ? <Check size={17} strokeWidth={3} aria-hidden /> : <ArrowRight size={17} aria-hidden />}
          </button>
          <p className="mt-6 flex flex-wrap items-center gap-x-2 text-sm text-white/70">
            <button type="button" className="inline-flex items-center gap-1.5 font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-gold-300" onClick={() => setList(!list)}>
              {list ? <Network size={15} aria-hidden /> : <List size={15} aria-hidden />}
              {list ? "Tree view" : "List view"}
            </button>
            <span aria-hidden>/</span>2 named people
          </p>
          {state.notesDone && (
            <button type="button" className="btn-gold-outline mt-7" onClick={() => go("meetings")}>
              Go to signing day
              <ArrowRight size={17} aria-hidden />
            </button>
          )}
        </section>
      </div>
    </>
  );
}

// ---- meetings: signing day ----------------------------------------------------

const CHECK_ICON: Record<string, LucideIcon> = { final: ScrollText, identification: IdCard, witnesses: Users };

export function MeetingsView({ state, dispatch, go }: ViewProps) {
  const [choosing, setChoosing] = useState(false);
  const chosen = SIGNING_PREFERENCES.find((p) => p.id === state.preference);
  const kept = keptQuestions(state);
  return (
    <>
      <Title eyebrow={["Office appointment", state.preference ? "Awaiting confirmation" : "Not yet requested"]}>
        Signing <em>day.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-labelledby="checklist-title">
          <CardTitle eyebrow={["Checklist"]} id="checklist-title">
            Before you travel
          </CardTitle>
          <div className="mt-3">
            {SIGNING_CHECKS.map((c) => {
              const on = state.ready.includes(c.id);
              return (
                <Row
                  key={c.id}
                  icon={CHECK_ICON[c.id]}
                  title={c.title}
                  sub={c.sub}
                  pressed={on}
                  onClick={() => dispatch({ type: "ready", id: c.id })}
                  right={on ? <span className="badge-teal !px-3 !py-1 !text-xs">Ready</span> : undefined}
                />
              );
            })}
          </div>
          <p className="notice-amber mt-4 text-[0.97rem]">Please wait for staff confirmation before coming in.</p>
        </section>

        <section className={cardNavy} aria-labelledby="signing-title" aria-live="polite">
          <CardTitle eyebrow={[SITE.city]} id="signing-title">
            {chosen ? "Preference sent" : "Request a signing time"}
          </CardTitle>
          <p className="mt-4 flex items-start gap-2.5 text-white/85">
            <MapPin size={18} aria-hidden className="mt-0.5 shrink-0 text-gold-300" />
            <span>{SITE.street}</span>
          </p>
          {chosen && !choosing ? (
            <>
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-gold-300">
                <CalendarDays size={15} aria-hidden />
                {chosen.label}
              </p>
              <p className="mt-4 text-white/75">The office confirms a time with you. In this sample, no one receives the request.</p>
              <button type="button" className="btn-gold-outline mt-6" onClick={() => setChoosing(true)}>
                Change preference
              </button>
            </>
          ) : choosing ? (
            <div className="mt-5 grid gap-2.5" role="group" aria-label="Signing time preference">
              {SIGNING_PREFERENCES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={state.preference === p.id}
                  onClick={() => {
                    dispatch({ type: "prefer", id: p.id });
                    setChoosing(false);
                  }}
                  className="flex items-center justify-between rounded-2xl border border-white/20 bg-white/5 px-5 py-3.5 text-left font-semibold text-white transition-colors hover:border-gold-300 hover:bg-white/10"
                >
                  {p.label}
                  <ArrowRight size={17} aria-hidden className="text-gold-300" />
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="btn-gold mt-6" onClick={() => setChoosing(true)}>
              Choose a preference
              <ArrowRight size={17} aria-hidden />
            </button>
          )}
          <p className="mt-7 text-sm text-white/70">
            Need an accommodation?{" "}
            <button type="button" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-gold-300" onClick={() => go("messages")}>
              Message the team.
            </button>
          </p>
        </section>

        <section className={`${card} lg:col-span-2`} aria-labelledby="kept-title">
          <CardTitle eyebrow={["Your private list"]} id="kept-title">
            For the meeting
          </CardTitle>
          {kept.length === 0 ? (
            <p className="mt-3 text-ink-500">Questions you keep while reading your draft appear here.</p>
          ) : (
            <ol className="mt-3">
              {kept.map((q, i) => (
                <li key={q.id} className="row items-start !py-4">
                  <span aria-hidden className="tile font-serif text-[1.25rem] text-navy-900">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{q.text}</span>
                    <span className="row-sub">{q.from}</span>
                  </span>
                  <button type="button" onClick={() => dispatch({ type: "keep", id: q.id })} aria-label={`Remove: ${q.text}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-400 transition-colors hover:bg-navy-900/5 hover:text-navy-900">
                    <X size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}

// ---- messages -----------------------------------------------------------------

export function MessagesView({ state, dispatch }: ViewProps) {
  const sent = REPLIES.filter((r) => state.replies.includes(r.id)).sort((a, b) => state.replies.indexOf(a.id) - state.replies.indexOf(b.id));
  return (
    <>
      <Title eyebrow={["Private messages", `Matter ${SAMPLE.matter.number}`]}>
        Your <em>messages.</em>
      </Title>
      <div className="mt-7 grid gap-5 lg:grid-cols-[1.3fr_1fr] lg:gap-6">
        <section className={card} aria-label="Conversation" aria-live="polite">
          <div className="max-w-[34rem] rounded-2xl rounded-tl-md bg-ivory-50 px-5 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-700">From the office</p>
            <p className="mt-1.5 font-semibold text-navy-900">{OFFICE_MESSAGE.title}</p>
            <p className="mt-1.5 text-ink-700">{OFFICE_MESSAGE.body}</p>
          </div>
          {sent.map((r) => (
            <div key={r.id} className="ml-auto mt-4 max-w-[26rem] rounded-2xl rounded-tr-md bg-navy-900 px-5 py-3.5 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-300">{SAMPLE.client.first}</p>
              <p className="mt-1">{r.text}</p>
            </div>
          ))}
          {state.successorAsked && (
            <div className="ml-auto mt-4 max-w-[26rem] rounded-2xl rounded-tr-md bg-navy-900 px-5 py-3.5 text-white">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-300">{SAMPLE.client.first} · About the trustee guide</p>
              <p className="mt-1">{SUCCESSOR_ASK}</p>
            </div>
          )}
          {(sent.length > 0 || state.successorAsked) && <p className="notice-teal mt-5 text-[0.95rem]">In the real portal a member of staff answers here. This is a sample, so no one receives it.</p>}
        </section>

        <section className={cardNavy} aria-labelledby="reply-title">
          <CardTitle eyebrow={["Reply"]} id="reply-title">
            Choose a reply
          </CardTitle>
          <div className="mt-5 grid gap-2.5">
            {REPLIES.map((r) => {
              const done = state.replies.includes(r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={done}
                  onClick={() => dispatch({ type: "reply", id: r.id })}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/20 bg-white/5 px-5 py-3.5 text-left font-semibold text-white transition-colors hover:border-gold-300 hover:bg-white/10 disabled:opacity-50 disabled:hover:border-white/20 disabled:hover:bg-white/5"
                >
                  {r.text}
                  {done ? <Check size={17} strokeWidth={3} aria-hidden className="shrink-0 text-gold-300" /> : <ArrowRight size={17} aria-hidden className="shrink-0 text-gold-300" />}
                </button>
              );
            })}
          </div>
          <p className="mt-6 text-sm text-white/65">The preview has no box to type in, so nothing private can be entered here.</p>
        </section>
      </div>
    </>
  );
}

// ---- connections, session and help ------------------------------------------

export function ConnectionsView({ state, go }: ViewProps) {
  const title =
    state.title === "allowed"
      ? { badge: "One request allowed", sub: "A separate company. It was asked one question: the recording status." }
      : state.title === "revoked"
        ? { badge: "Access revoked", sub: "A separate company. Nothing more is asked for or received." }
        : { badge: "Not connected", sub: "A separate company. Sees nothing from this matter." };
  const titleBadge = `items-center rounded-full px-3 py-1 text-xs font-semibold ${state.title === "allowed" ? "bg-gold-100 text-gold-700" : "bg-navy-900/5 text-ink-700"}`;
  return (
    <>
      <Title eyebrow={["Connections", "Your choice"]}>
        Who sees <em>what.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-label="Connections">
          <div className="row !py-4">
            <span aria-hidden className="tile"><ScrollText size={20} strokeWidth={1.6} /></span>
            <span className="min-w-0 flex-1">
              <span className="row-title">{SITE.shortName}</span>
              <span className="row-sub">Your law firm. Sees this matter.</span>
              <span className={`badge-teal !px-3 !py-1 !text-xs ${BADGE_UNDER}`}>Connected</span>
            </span>
            <span className={`badge-teal shrink-0 !px-3 !py-1 !text-xs ${BADGE_BESIDE}`}>Connected</span>
          </div>
          <div className="row !py-4" aria-live="polite">
            <span aria-hidden className="tile"><Lock size={20} strokeWidth={1.6} /></span>
            <span className="min-w-0 flex-1">
              <span className="row-title">{SITE.titleCompany}</span>
              <span className="row-sub">{title.sub}</span>
              <span className={`${titleBadge} ${BADGE_UNDER}`}>{title.badge}</span>
            </span>
            <span className={`shrink-0 ${titleBadge} ${BADGE_BESIDE}`}>{title.badge}</span>
          </div>
          <Link href="/title-company/" className="link-quiet mt-5 inline-flex items-center gap-1.5 text-[0.97rem]">
            How the two companies differ
            <ArrowUpRight size={15} aria-hidden />
          </Link>
        </section>
        <section className={cardNavy} aria-labelledby="share-title">
          <CardTitle eyebrow={[state.title === "allowed" ? "By your choice" : "By default"]} id="share-title">
            {state.title === "allowed" ? "One question, nothing more." : "Nothing is shared."}
          </CardTitle>
          <p className="mt-4 text-white/75">
            The law firm and the title company are engaged separately. Your matter stays with the law firm unless you
            ask, in writing, for something to be passed on.
          </p>
          <button type="button" className="btn-gold mt-7" onClick={() => go("permission")}>
            {state.title === "allowed" ? "View permission" : "Review a request"}
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        <section className={`${card} lg:col-span-2`} aria-labelledby="optional-title">
          <CardTitle eyebrow={["Optional", "Each one is your choice"]} id="optional-title">
            From here
          </CardTitle>
          <div className="mt-3 xl:grid xl:grid-cols-3 xl:gap-x-8 xl:[&>*]:!border-t-0">
            <Row icon={Lock} title="Connect by choice" sub="One request to the title company, or none" onClick={() => go("permission")} />
            <Row
              icon={state.record === "differs" ? TriangleAlert : GitCompareArrows}
              title={state.record === "differs" ? "A record needs review" : "One home, two timelines"}
              sub={state.record === "differs" ? "The property references differ" : "Legal work beside the closing"}
              onClick={() => go(state.record === "differs" ? "record" : "timelines")}
            />
            <Row icon={HandHeart} title="Prepare a successor" sub="An optional guide for a future trustee" onClick={() => go("successor")} />
          </div>
        </section>
      </div>
    </>
  );
}

export function SessionView({ dispatch, go }: ViewProps) {
  return (
    <>
      <Title eyebrow={["Secure session", "Sample"]}>
        This <em>session.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-label="Session details">
          <Row icon={Users} title={`Signed in as ${SAMPLE.client.name}`} sub="A fictional client, for this preview" />
          <Row icon={Lock} title="A one-time code, not a password" sub="Nothing to remember, reuse or lose" />
          <Row icon={FileText} title="Kept in this browser tab only" sub="Close the tab and the sample starts again" />
        </section>
        <section className={cardNavy} aria-labelledby="leave-title">
          <CardTitle eyebrow={["When you are done"]} id="leave-title">
            Leave nothing behind.
          </CardTitle>
          <p className="mt-4 text-white/75">The preview saves nothing outside this tab and sends nothing to the firm.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-gold"
              onClick={() => {
                dispatch({ type: "reset" });
                go("fees");
              }}
            >
              Start the sample again
              <RotateCcw size={17} aria-hidden />
            </button>
            <Link href="/portal/" className="btn-gold-outline">
              Leave the preview
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

export function HelpView() {
  return (
    <>
      <Title eyebrow={["Get help", SITE.hours]}>
        Speak to <em>the office.</em>
      </Title>
      <div className={grid}>
        <section className={cardNavy} aria-label="Phone numbers">
          <Eyebrow parts={["By phone"]} className="!text-[0.72rem]" />
          <p className="mt-3 flex items-center gap-3 font-serif text-[2.6rem] leading-none sm:text-[3rem]">
            <Phone size={24} aria-hidden className="text-gold-300" />
            <a href={`tel:${SITE.phones.broward.tel}`} className="text-white no-underline hover:text-gold-300">
              {SITE.phones.broward.display}
            </a>
          </p>
          <p className="mt-3 text-white/75">
            Broward <span aria-hidden className="mx-1.5">·</span>
            <a href={`tel:${SITE.phones.miamiDade.tel}`} className="text-white no-underline hover:text-gold-300">
              {SITE.phones.miamiDade.display}
            </a>{" "}
            Miami-Dade
          </p>
          <p className="mt-6 text-white/75">
            {SITE.street}
            <br />
            {SITE.city}, {SITE.region}
          </p>
        </section>
        <section className={card} aria-label="When to call">
          <p className="font-serif text-[1.7rem] leading-tight text-navy-900">For a deadline, call.</p>
          <p className="mt-3 text-ink-700">A message in a portal cannot protect a deadline. If a date is close, phone the office during {SITE.hoursLong}.</p>
          <p className="notice-amber mt-5 text-[0.97rem]">This is a preview. Clients of the firm should use the phone numbers here, not the sample.</p>
        </section>
      </div>
    </>
  );
}
