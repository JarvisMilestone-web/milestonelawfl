"use client";
import { useReducer, useState } from "react";
import { ArrowRight, BellOff, BellRing, Check, Lock, LockOpen, RotateCcw, UserCheck, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import DeskFrame from "@/components/desk/DeskFrame";
import { CardTitle, Dialog, Fold, Title, card, cardNavy, grid } from "@/components/portal/PortalViews";
import { Eyebrow } from "@/components/ui";
import { CALENDAR_ENTRY, INTAKE_SAMPLE, INTAKE_START, approvedMessage, intakeCan, intakeHistory, intakeReducer, intakeRows, invitationOpen, staffCard } from "@/lib/practice-desk";

/**
 * "Review before engagement": a possible name match at intake.
 *
 * The engagement invitation is held until a lawyer has looked. Scheduling
 * staff can ask for the review and are told its outcome; this screen never
 * shows them who or what matched. It runs on one invented file: the firm's
 * conflict system is not part of this website.
 */
export default function IntakeReview() {
  const [state, dispatch] = useReducer(intakeReducer, INTAKE_START);
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState(false);
  const staff = staffCard(state);
  const approved = approvedMessage(state);
  const released = invitationOpen(state);
  const rows = intakeRows(state);
  const lines = intakeHistory(state);

  const icon: Record<string, LucideIcon> = {
    invitation: released ? LockOpen : Lock,
    owner: UserCheck,
    automation: state.stage === "cleared" ? BellRing : BellOff,
  };

  return (
    <DeskFrame
      current="intake"
      banner={
        <>
          <strong className="font-semibold">Sample.</strong> One invented file. The firm&apos;s conflict records are not on this website, and nothing here is a real person or a real match.
        </>
      }
    >
      <Title eyebrow={["Restricted intake", `Sample ${INTAKE_SAMPLE.ref}`]}>
        Review before <em>engagement.</em>
      </Title>

      <div className={grid}>
        <section className={card} aria-labelledby="match-title">
          <CardTitle eyebrow={["Restricted conflict workflow"]} id="match-title">
            Possible name match
          </CardTitle>
          <p className="mt-3 text-[1.05rem] leading-relaxed text-ink-500">Open authorized records in the conflict system. Keep other parties and case details out of the calendar.</p>
          <div className="mt-3" aria-live="polite">
            {rows.map((r) => (
              <Fold key={r.id} icon={icon[r.id]} title={r.title} sub={r.sub} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}>
                {r.detail}
              </Fold>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {state.stage === "flagged" && (
              <button type="button" className="btn-gold" onClick={() => dispatch({ type: "request" })}>
                Request lawyer review
                <ArrowRight size={17} aria-hidden />
              </button>
            )}
            {state.stage === "requested" && (
              <>
                <button type="button" className="btn-navy max-w-full !whitespace-normal text-center" disabled={!intakeCan(state, "clear")} onClick={() => dispatch({ type: "clear" })}>
                  Lawyer&apos;s answer: cleared
                  <Check size={17} aria-hidden className="shrink-0" />
                </button>
                <button type="button" className="btn-ghost max-w-full !whitespace-normal text-center" disabled={!intakeCan(state, "decline")} onClick={() => dispatch({ type: "decline" })}>
                  Lawyer&apos;s answer: not proceeding
                  <X size={17} aria-hidden className="shrink-0" />
                </button>
              </>
            )}
            {(state.stage === "cleared" || state.stage === "declined") && (
              <button type="button" className="btn-ghost" onClick={() => dispatch({ type: "restart" })}>
                Run the sample again
                <RotateCcw size={16} aria-hidden />
              </button>
            )}
          </div>
          {state.stage === "requested" && <p className="mt-3 text-sm leading-relaxed text-ink-500">In this sample you give the lawyer&apos;s answer. On the real desk only the duty attorney can, from the conflict system.</p>}
        </section>

        <section className={cardNavy} aria-labelledby="staff-title" aria-live="polite">
          <Eyebrow parts={[staff.eyebrow]} className="!text-[0.72rem]" />
          {/* Keyed so the new outcome rises in when the review moves. */}
          <h2 key={staff.title} id="staff-title" className="rise mt-3 font-serif text-[2.6rem] leading-[1.02] sm:text-[3.2rem]">
            {staff.title}
          </h2>
          <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-white/80">{staff.body}</p>
          <p
            className={`mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${
              staff.tone === "cleared" ? "bg-teal-100 text-teal-700" : staff.tone === "declined" ? "bg-amber-100 text-amber-800" : "bg-white/10 text-gold-300"
            }`}
          >
            {released ? <LockOpen size={15} aria-hidden /> : <Lock size={15} aria-hidden />}
            {released ? "Invitation released" : "Invitation held"}
          </p>
          {staff.tone !== "cleared" && (
            <div className="mt-7">
              <button type="button" className="btn-gold-outline" onClick={() => setMessage(true)}>
                Preview message
                <ArrowRight size={17} aria-hidden />
              </button>
            </div>
          )}
        </section>

        <section className={card} aria-labelledby="calendar-title">
          <CardTitle eyebrow={["What the calendar may hold"]} id="calendar-title">
            A reference, never a reason
          </CardTitle>
          <dl className="mt-3">
            {CALENDAR_ENTRY.map((c) => (
              <div key={c.label} className="row !gap-4 !py-3.5">
                <dt className="w-32 shrink-0 font-semibold text-navy-900">{c.label}</dt>
                <dd className={`flex min-w-0 flex-1 items-center gap-2 ${c.shown ? "text-ink-700" : "text-ink-500"}`}>
                  {!c.shown && <Lock size={15} aria-hidden className="shrink-0 text-gold-600" />}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.value}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={card} aria-labelledby="intake-history">
          <CardTitle eyebrow={["History", "Newest first"]} id="intake-history">
            What happened
          </CardTitle>
          <ol className="mt-3" reversed>
            {lines.map((l) => (
              <li key={l.n} className="row rise items-start !gap-4 !py-3.5">
                <span aria-hidden className="w-7 shrink-0 font-semibold tabular-nums text-gold-700">
                  {l.n}
                </span>
                <span className="min-w-0 text-ink-700">{l.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {message && (
        <Dialog title={approved.title} onClose={() => setMessage(false)}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Sample wording · The firm approves its own before use</p>
          <p className="mt-4 rounded-2xl bg-ivory-50 px-5 py-4 font-serif text-[1.2rem] leading-relaxed text-ink-900">{approved.body}</p>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">It says nothing about why. A caller is never told that a name matched, or whose.</p>
          <button type="button" className="btn-ghost mt-7" onClick={() => setMessage(false)}>
            Close
          </button>
        </Dialog>
      )}
    </DeskFrame>
  );
}
