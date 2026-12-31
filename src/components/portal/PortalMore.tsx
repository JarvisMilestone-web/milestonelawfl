"use client";
import { useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  Files,
  FileSearch,
  History,
  House,
  Landmark,
  LoaderCircle,
  Lock,
  Shield,
  UserCheck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Photo from "@/components/Photo";
import AssetArt from "@/components/portal/AssetArt";
import { BADGE_BESIDE, BADGE_UNDER, CardTitle, Dialog, Row, Steps, Title, card, cardNavy, grid } from "@/components/portal/PortalViews";
import type { ViewProps } from "@/components/portal/PortalViews";
import { Eyebrow } from "@/components/ui";
import {
  ASSETS,
  CHANGES,
  GUIDE_QUESTIONS,
  PERMISSION_TERMS,
  SAMPLE,
  SHARING_ROWS,
  SUCCESSOR_CHECKS,
  assetOf,
  assetStatus,
  checkinNotice,
  evidenceRows,
  fundingSummary,
  legalTimeline,
  nextAsset,
  permissionNotice,
  recordHistory,
  settlementTimeline,
  trackerNotice,
} from "@/lib/portal-sample";
import type { AssetId, AssetStatus } from "@/lib/portal-sample";
import { SITE } from "@/lib/site";

/**
 * The later screens of the client portal preview: what a client would see
 * once a home, a trust and the years after signing come into the matter.
 * Like the first screens they run on the one sample matter, have no field to
 * type in and send nothing anywhere.
 */

/** A row that opens to say more. */
function Fold({ icon: Icon, title, sub, children, open, onToggle }: { icon: LucideIcon; title: string; sub: string; children: ReactNode; open: boolean; onToggle: () => void }) {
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

/** The mark that a button in this preview stands in for someone else's work. */
function SampleNote({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <p className={`mt-3 text-sm leading-relaxed ${dark ? "text-white/60" : "text-ink-500"}`}>{children}</p>;
}

// ---- connect by choice: the one-time request ---------------------------------

export function PermissionView({ state, dispatch, go }: ViewProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [review, setReview] = useState(false);
  const notice = permissionNotice(state);
  const allowed = state.title === "allowed";

  return (
    <>
      <Title eyebrow={["Optional", "Separately engaged providers"]}>
        Connect <em>by choice.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-labelledby="permission-title">
          <CardTitle eyebrow={["One-time request"]} id="permission-title">
            {SITE.titleCompany}
          </CardTitle>
          <p className="mt-3 text-[1.05rem] leading-relaxed text-ink-500">
            May we request the recording status for this property? Your legal services remain available either way.
          </p>
          <div className="mt-3">
            {SHARING_ROWS.map((r) => (
              <Fold key={r.id} icon={r.id === "shared" ? Check : Lock} title={r.title} sub={r.sub} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}>
                {r.detail}
              </Fold>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-3" aria-live="polite">
            {allowed ? (
              <>
                <button type="button" className="btn-navy" onClick={() => go("timelines")}>
                  See the two timelines
                  <ArrowRight size={17} aria-hidden />
                </button>
                <button type="button" className="btn-ghost" onClick={() => dispatch({ type: "title-revoke" })}>
                  Revoke future access
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-navy" onClick={() => setReview(true)}>
                  Review permission
                  <ArrowRight size={17} aria-hidden />
                </button>
                {state.title === "unasked" ? (
                  <button type="button" className="btn-ghost" onClick={() => dispatch({ type: "title-separate" })}>
                    Keep separate
                    <ArrowRight size={17} aria-hidden />
                  </button>
                ) : (
                  <p className="inline-flex items-center gap-2 self-center rounded-full bg-navy-900/5 px-4 py-2 text-sm font-semibold text-ink-700">
                    <Lock size={14} aria-hidden />
                    {state.title === "revoked" ? "Access revoked" : "Kept separate"}
                  </p>
                )}
              </>
            )}
          </div>
        </section>

        <section className={cardNavy} aria-labelledby="controls-title">
          <Eyebrow parts={["Permission controls"]} className="!text-[0.72rem]" />
          <h2 id="controls-title" className="sr-only">
            Permission controls
          </h2>
          <Steps lines={PERMISSION_TERMS.map((t) => ({ title: t.title, sub: t.sub, state: "done" as const }))} dark />
          <p aria-live="polite" className={`mt-7 rounded-2xl px-5 py-4 text-[1.02rem] ${notice.tone === "sent" ? "bg-gold-100 text-navy-900" : "bg-teal-100 text-teal-700"}`}>
            {notice.text}
          </p>
        </section>
      </div>

      {review && (
        <Dialog title="One request, read before you allow it" onClose={() => setReview(false)}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Sample only · Nothing is sent from this preview</p>
          <p className="mt-3 font-serif text-[1.7rem] leading-tight text-navy-900">Ask {SITE.titleCompany} one question.</p>
          <dl className="mt-4">
            <div className="row items-start !py-3.5">
              <dt className="w-28 shrink-0 font-semibold text-navy-900">Sent</dt>
              <dd className="text-ink-700">{SHARING_ROWS[0].detail}</dd>
            </div>
            <div className="row items-start !py-3.5">
              <dt className="w-28 shrink-0 font-semibold text-navy-900">Not sent</dt>
              <dd className="text-ink-700">{SHARING_ROWS[1].detail}</dd>
            </div>
            {PERMISSION_TERMS.slice(2).map((t) => (
              <div key={t.title} className="row items-start !py-3.5">
                <dt className="w-28 shrink-0 font-semibold text-navy-900">{t.title}</dt>
                <dd className="text-ink-700">{t.sub}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">
            The law firm and the title company are separate companies, engaged separately. Saying no changes nothing
            about your legal work.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-gold"
              onClick={() => {
                dispatch({ type: "title-allow" });
                setReview(false);
              }}
            >
              Allow this one request
              <ArrowRight size={17} aria-hidden />
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                dispatch({ type: "title-separate" });
                setReview(false);
              }}
            >
              Keep separate
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

// ---- one home, two timelines ----------------------------------------------------

export function TimelinesView({ state, dispatch, go }: ViewProps) {
  const settlement = settlementTimeline(state);
  const notice = trackerNotice(state);
  return (
    <>
      <Title eyebrow={["Linked example", "Separate transfer engagement"]}>
        One home, <em>two timelines.</em>
      </Title>
      <div className={grid}>
        <section className={card} aria-labelledby="legal-title">
          <CardTitle eyebrow={[SITE.shortName]} id="legal-title">
            Legal work
          </CardTitle>
          <Steps lines={legalTimeline(state).map((s) => ({ title: s.title, sub: s.status, state: s.state }))} />
          <button type="button" className="btn-ghost mt-7" onClick={() => go("messages")}>
            Ask the lawyer
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        <section className={cardNavy} aria-labelledby="settlement-title" aria-live="polite">
          <CardTitle eyebrow={[SITE.titleCompany]} id="settlement-title">
            Settlement status
          </CardTitle>
          {settlement ? (
            <>
              <Steps lines={settlement.map((s) => ({ title: s.title, sub: s.status, state: s.state }))} dark />
              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" className="btn-gold" onClick={() => go("permission")}>
                  View permission
                  <ArrowRight size={17} aria-hidden />
                </button>
                {state.title === "allowed" && state.record === "pending" && (
                  <button type="button" className="btn-gold-outline" onClick={() => dispatch({ type: "record-arrives" })}>
                    Receive the sample status
                  </button>
                )}
              </div>
              {state.title === "allowed" && state.record === "pending" && <SampleNote dark>In this preview the title company&apos;s answer is a sample. Press the button to see one arrive.</SampleNote>}
              {state.title === "revoked" && <SampleNote dark>Access revoked. Nothing new is asked for. What had already arrived stays in your file.</SampleNote>}
            </>
          ) : (
            <>
              <p className="mt-6 flex items-start gap-3 text-white/80">
                <Lock size={19} aria-hidden className="mt-0.5 shrink-0 text-gold-300" />
                <span>Not connected. Nothing from the title company is shown here unless you allow one status request.</span>
              </p>
              <button type="button" className="btn-gold mt-7" onClick={() => go("permission")}>
                View permission
                <ArrowRight size={17} aria-hidden />
              </button>
            </>
          )}
        </section>
      </div>

      <p aria-live="polite" className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mt-6 ${notice.tone === "teal" ? "notice-teal" : "notice-amber"}`}>
        <span>
          <strong className="font-semibold">{notice.lead}</strong> {notice.text}
        </span>
        {state.record === "differs" && (
          <button type="button" className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4" onClick={() => go("record")}>
            See what differs
            <ArrowRight size={15} aria-hidden />
          </button>
        )}
      </p>
    </>
  );
}

// ---- a record needs review ------------------------------------------------------

const EVIDENCE_ICON: Record<string, LucideIcon> = { expected: Files, incoming: FileSearch, status: History };

export function RecordView({ state, dispatch, go }: ViewProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [history, setHistory] = useState(false);

  if (state.record === "pending") {
    return (
      <>
        <Title eyebrow={["Recording evidence", "Nothing to review"]}>
          No record <em>yet.</em>
        </Title>
        <section className={`${card} mt-7 max-w-2xl`}>
          <p className="font-serif text-[1.7rem] leading-tight text-navy-900">A record appears here when one arrives.</p>
          <p className="mt-3 text-ink-700">Until then the two timelines show where the home stands. Nothing is marked recorded on a signature alone.</p>
          <button type="button" className="btn-gold mt-6" onClick={() => go("timelines")}>
            See the two timelines
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>
      </>
    );
  }

  const settled = state.record === "verified";
  return (
    <>
      <Title eyebrow={[settled ? "Settled" : "Attention", "Recording evidence"]}>
        {settled ? (
          <>
            The record is <em>confirmed.</em>
          </>
        ) : (
          <>
            A record needs <em>review.</em>
          </>
        )}
      </Title>
      <p aria-live="polite" className={`mt-6 ${settled ? "notice-teal" : "notice-amber"}`}>
        {settled ? "A corrected record arrived. An attorney compared it with your deed, and the file is marked recorded." : "The property references differ. The file has not been marked recorded."}
      </p>
      <div className="mt-5 grid gap-5 lg:grid-cols-2 lg:gap-6">
        <section className={card} aria-labelledby="evidence-title">
          <Eyebrow parts={["Compare evidence"]} className="!text-[0.72rem]" />
          <h2 id="evidence-title" className="sr-only">
            Compare evidence
          </h2>
          <div className="mt-1">
            {evidenceRows(state).map((r) => (
              <Fold key={r.id} icon={EVIDENCE_ICON[r.id]} title={r.title} sub={r.sub} open={open === r.id} onToggle={() => setOpen(open === r.id ? null : r.id)}>
                {r.detail}
              </Fold>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-6" onClick={() => setHistory(true)}>
            View status history
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        <section className={cardNavy} aria-labelledby="owner-title" aria-live="polite">
          <Eyebrow parts={["Owned by the law firm"]} className="!text-[0.72rem]" />
          <h2 id="owner-title" className="mt-3 font-serif text-[2.6rem] leading-[1.02] sm:text-[3.2rem]">
            {settled ? "Checked at the source." : "We’ll check the source."}
          </h2>
          <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-white/80">
            {settled
              ? "Nothing more is needed from you. The recorded copy is in your file."
              : "No action is needed from you now. The office will review the record and contact you through this portal."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {settled ? (
              <button type="button" className="btn-gold" onClick={() => go("timelines")}>
                See the two timelines
                <ArrowRight size={17} aria-hidden />
              </button>
            ) : (
              <>
                <button type="button" className="btn-gold" onClick={() => go("messages")}>
                  Message the team
                  <ArrowRight size={17} aria-hidden />
                </button>
                <button type="button" className="btn-gold-outline" onClick={() => dispatch({ type: "record-settled" })}>
                  Show the office&apos;s answer
                </button>
              </>
            )}
          </div>
          {!settled && <SampleNote dark>In this preview the office&apos;s answer is ready at once. A real review takes the time it takes.</SampleNote>}
        </section>
      </div>

      {history && (
        <Dialog title="Status history" onClose={() => setHistory(false)}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Sample matter {SAMPLE.matter.number} · Oldest first</p>
          <Steps lines={recordHistory(state)} />
          <button type="button" className="btn-ghost mt-7" onClick={() => setHistory(false)}>
            Close
          </button>
        </Dialog>
      )}
    </>
  );
}

// ---- what still needs attention: the funding review ---------------------------

const ASSET_ICON: Record<AssetId, LucideIcon> = { home: House, bank: Landmark, beneficiary: Shield };

function Badge({ status, className }: { status: AssetStatus; className: string }) {
  return status.verified ? (
    <span className={`badge-teal shrink-0 !px-3.5 !py-1.5 ${className}`}>{status.badge}</span>
  ) : (
    <span className={`shrink-0 items-center rounded-full border border-gold-500/50 bg-gold-100 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-gold-700 ${className}`}>{status.badge}</span>
  );
}

export function FundingView({ state, dispatch, go }: ViewProps) {
  const summary = fundingSummary(state);
  const asset = assetOf(state.asset);
  const status = assetStatus(state, asset.id);
  const next = nextAsset(state);
  const kept = state.kept.includes(`asset-${asset.id}`);

  return (
    <>
      <Title eyebrow={["Trust example", "Funding review"]}>
        What still needs <em>attention?</em>
      </Title>
      <div className="mt-6 inline-flex max-w-full flex-wrap rounded-3xl border border-navy-900/20 bg-white p-1 sm:rounded-full" role="group" aria-label="Plan review">
        <button type="button" onClick={() => go("review")} className="rounded-full px-5 py-2.5 text-[0.95rem] font-semibold text-navy-900 transition-colors hover:bg-navy-900/5">
          The draft and the people
        </button>
        <button type="button" aria-pressed className="rounded-full bg-navy-900 px-5 py-2.5 text-[0.95rem] font-semibold text-white">
          Funding
        </button>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.22fr_1fr] lg:gap-6">
        <section className={card} aria-labelledby="register-title">
          <Eyebrow parts={["Asset register"]} className="!text-[0.72rem]" />
          <h2 id="register-title" className="sr-only">
            Asset register
          </h2>
          <div className="mt-1" role="group" aria-label="Assets">
            {ASSETS.map((a) => {
              const s = assetStatus(state, a.id);
              const on = a.id === asset.id;
              const Icon = ASSET_ICON[a.id];
              return (
                <button key={a.id} type="button" aria-pressed={on} onClick={() => dispatch({ type: "asset", id: a.id })} className="row w-full !py-4 text-left">
                  <span aria-hidden className={`tile transition-colors ${on ? "!bg-navy-900 !text-gold-300" : ""}`}>
                    <Icon size={20} strokeWidth={1.7} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="row-title">{a.name}</span>
                    <span className="row-sub">{s.sub}</span>
                    <Badge status={s} className={BADGE_UNDER} />
                  </span>
                  <Badge status={s} className={BADGE_BESIDE} />
                </button>
              );
            })}
          </div>
          <p aria-live="polite" className="notice-teal mt-4">
            {summary.text}
          </p>
          <button type="button" className="btn-navy mt-6 disabled:cursor-not-allowed disabled:opacity-50" disabled={next === null || next === asset.id} onClick={() => next && dispatch({ type: "asset", id: next })}>
            View the next request
            <ArrowRight size={17} aria-hidden />
          </button>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">Signing a trust verifies none of these. Each is marked only when its own evidence has been reviewed.</p>
        </section>

        <section className={cardNavy} aria-labelledby="asset-title" aria-live="polite">
          <Eyebrow parts={["Selected asset", asset.kind]} className="!text-[0.72rem]" />
          <h2 id="asset-title" className="sr-only">
            {asset.name}
          </h2>
          {/* Keyed so the drawing rises in when another asset is chosen. */}
          <div key={asset.id} className="rise mx-auto mt-2 max-w-[22rem]">
            <AssetArt asset={asset.id} reviewed={status.verified} />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[1.15rem] text-white">{asset.evidence}</p>
            <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${status.verified ? "bg-teal-100 text-teal-700" : "bg-white/10 text-gold-300"}`}>{status.evidence}</span>
          </div>
          <p className="mt-4 leading-relaxed text-white/75">{status.next}</p>

          {asset.id === "bank" && state.bank === "waiting" && (
            <>
              <button type="button" className="btn-gold mt-6" onClick={() => dispatch({ type: "bank-sent" })}>
                Use the sample letter
                <ArrowRight size={17} aria-hidden />
              </button>
              <SampleNote dark>No file is chosen or read in this preview. A sample letter stands in for the bank&apos;s.</SampleNote>
            </>
          )}
          {asset.id === "bank" && state.bank === "received" && (
            <p className="mt-6 inline-flex items-center gap-2.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-gold-300">
              <LoaderCircle size={16} aria-hidden className="animate-spin motion-reduce:animate-none" />
              The attorney is reading the letter
            </p>
          )}
          {asset.question && (
            <div className="mt-6">
              <button type="button" className="btn-gold" aria-pressed={kept} onClick={() => dispatch({ type: "keep", id: `asset-${asset.id}` })}>
                {kept ? "Kept for the meeting" : "Keep for the meeting"}
                {kept ? <Check size={17} strokeWidth={3} aria-hidden /> : <ArrowRight size={17} aria-hidden />}
              </button>
              <SampleNote dark>{asset.question}</SampleNote>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

// ---- prepare a successor: the optional trustee guide ---------------------------

const CHECK_ICON: Record<string, LucideIcon> = { eligibility: BadgeCheck, recipient: UserCheck, terms: BookOpen };

export function SuccessorView({ state, dispatch, go }: ViewProps) {
  const [open, setOpen] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  return (
    <>
      <Title eyebrow={["Optional service", "TrusteeClear"]}>
        Prepare a <em>successor.</em>
      </Title>
      <div className={grid}>
        <section className={cardNavy} aria-labelledby="orientation-title">
          <Eyebrow parts={["Orientation"]} className="!text-[0.72rem]" />
          <h2 id="orientation-title" className="mt-3 font-serif text-[2.6rem] leading-[1.02] sm:text-[3.2rem]">
            What would someone need to know?
          </h2>
          <p className="mt-5 max-w-md text-[1.05rem] leading-relaxed text-white/80">
            Prepare questions for a future trustee. No trust documents, asset values or contact details are sent by
            opening this guide.
          </p>
          <button type="button" className="btn-gold mt-7" onClick={() => setGuide(true)}>
            Preview the guide
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>

        <section className={card} aria-labelledby="before-title">
          <Eyebrow parts={["Before any invitation"]} className="!text-[0.72rem]" />
          <h2 id="before-title" className="sr-only">
            Before any invitation
          </h2>
          <div className="mt-1">
            {SUCCESSOR_CHECKS.map((c) => (
              <Fold key={c.id} icon={CHECK_ICON[c.id]} title={c.title} sub={c.sub} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)}>
                {c.detail}
                {c.id === "terms" && (
                  <a href="https://trusteeclear.com" target="_blank" rel="noopener noreferrer" className="link-quiet mt-2 inline-flex items-center gap-1.5">
                    Open TrusteeClear&apos;s own site
                    <ArrowUpRight size={15} aria-hidden />
                  </a>
                )}
              </Fold>
            ))}
          </div>
          <p className="notice-amber mt-4">No invitation has been sent.</p>
          <div className="mt-6" aria-live="polite">
            {state.successorAsked ? (
              <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="badge-teal">
                  <Check size={15} strokeWidth={3} aria-hidden className="mr-1.5" />
                  Asked. The office answers in Messages
                </span>
                <button type="button" className="link-quiet" onClick={() => go("messages")}>
                  Open messages
                </button>
              </p>
            ) : (
              <>
                {/* A long button in a narrow card wraps its words; it never pushes the page wider. */}
                <button type="button" className="btn-navy max-w-full !whitespace-normal text-center" onClick={() => dispatch({ type: "successor-ask" })}>
                  Ask the office about this
                  <ArrowRight size={17} aria-hidden className="shrink-0" />
                </button>
                <p className="mt-3 text-sm leading-relaxed text-ink-500">Sends one prepared question: is the trustee guide open to me?</p>
              </>
            )}
          </div>
        </section>
      </div>

      {guide && (
        <Dialog title="A preview of the trustee guide" onClose={() => setGuide(false)}>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Generic orientation · Nothing from your matter is in it</p>
          <p className="mt-3 font-serif text-[1.7rem] leading-tight text-navy-900">Five questions a future trustee tends to ask.</p>
          <ol className="mt-4">
            {GUIDE_QUESTIONS.map((q, i) => (
              <li key={q} className="row items-start !py-3.5">
                <span aria-hidden className="tile !h-10 !w-10 font-serif text-[1.15rem] text-navy-900">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 self-center text-[1.02rem] font-medium text-navy-900">{q}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">
            TrusteeClear is a separate technology product and does not give legal advice. The answers to these
            questions belong in a conversation with your attorney.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href="https://trusteeclear.com" target="_blank" rel="noopener noreferrer" className="btn-ghost">
              See TrusteeClear
              <ArrowUpRight size={16} aria-hidden />
            </a>
            <button type="button" className="btn-ghost" onClick={() => setGuide(false)}>
              Close
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

// ---- a year in review: the optional check-in ---------------------------------

const CHANGE_ICON: Record<string, LucideIcon> = { home: House, family: Users };

export function CheckinView({ state, dispatch, go }: ViewProps) {
  const [prefs, setPrefs] = useState(false);
  const asked = state.kept.filter((id) => id.startsWith("change-")).length;
  return (
    <>
      <Title eyebrow={["Optional check-in", "Your preferences"]}>
        A year <em>in review.</em>
      </Title>
      <div className={grid}>
        <figure className="relative aspect-[4/3] overflow-hidden rounded-4xl shadow-card lg:aspect-auto lg:min-h-[26rem]">
          <Photo name="family-4" alt="South Florida couple meeting with estate planning attorney" sizes="(min-width: 1024px) 34rem, 100vw" className="absolute inset-0 h-full w-full object-cover" />
          <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/85 via-navy-950/45 to-transparent px-6 pb-6 pt-16 text-[1.15rem] font-medium text-white sm:px-8">
            A change worth discussing?
          </figcaption>
        </figure>

        <section className={card} aria-labelledby="changed-title">
          <CardTitle eyebrow={["Since your last review"]} id="changed-title">
            Has anything changed?
          </CardTitle>
          <div className="mt-3">
            {CHANGES.map((c) => {
              const on = state.kept.includes(`change-${c.id}`);
              return (
                <Row
                  key={c.id}
                  icon={CHANGE_ICON[c.id]}
                  title={c.title}
                  sub={on ? c.question : c.sub}
                  pressed={on}
                  onClick={() => dispatch({ type: "keep", id: `change-${c.id}` })}
                  // A check, not a badge: on a phone a badge at the side would squeeze the words to one a line.
                  right={on ? <Check size={18} strokeWidth={3} aria-label="On your list" className="shrink-0 text-teal-700" /> : undefined}
                />
              );
            })}
            <div className="border-t border-navy-900/10">
              <button type="button" className="row w-full !py-4 text-left" aria-expanded={prefs} onClick={() => setPrefs(!prefs)}>
                <span aria-hidden className="tile">
                  <CalendarCheck size={20} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="row-title">Everything feels current</span>
                  <span className="row-sub">Skip this year or turn off reminders</span>
                </span>
                <ChevronRight size={18} aria-hidden className={`shrink-0 text-ink-400 transition-transform ${prefs ? "rotate-90" : ""}`} />
              </button>
              {prefs && (
                <div className="rise flex flex-wrap gap-2.5 pb-4 pl-[4.25rem]" role="group" aria-label="Yearly reminders">
                  {(
                    [
                      ["on", "Keep reminding me"],
                      ["skipped", "Skip this year"],
                      ["off", "Turn off reminders"],
                    ] as const
                  ).map(([value, label]) => (
                    <button key={value} type="button" className="chip !px-4 !py-2 !text-[0.9rem]" aria-pressed={state.reminders === value} onClick={() => dispatch({ type: "reminders", value })}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <p aria-live="polite" className="notice-teal mt-4 text-[0.97rem]">
            {checkinNotice(state)}
          </p>
          <button type="button" className="btn-gold mt-6" onClick={() => go("meetings")}>
            {asked > 0 ? "Prepare a review call" : "See my list for a call"}
            <ArrowRight size={17} aria-hidden />
          </button>
        </section>
      </div>
    </>
  );
}
