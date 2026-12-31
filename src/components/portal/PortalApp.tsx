"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CircleHelp,
  FileSearch,
  FileText,
  GitCompareArrows,
  HandHeart,
  KeyRound,
  LayoutGrid,
  Lock,
  MessageSquare,
  Receipt,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  ConnectionsView,
  Dialog,
  DocumentsView,
  EngagementView,
  HelpView,
  MeetingsView,
  MessagesView,
  OverviewView,
  ReviewView,
  SessionView,
} from "@/components/portal/PortalViews";
import { CheckinView, FundingView, PermissionView, RecordView, SuccessorView, TimelinesView } from "@/components/portal/PortalMore";
import { SAMPLE, START, SUBVIEWS, VIEWS, activity, canOpen, homeView, isView, nextStep, parentOf, parsePortal, portalReducer } from "@/lib/portal-sample";
import type { PortalAction, PortalState, ViewId } from "@/lib/portal-sample";
import { SITE } from "@/lib/site";

/**
 * The client portal preview: the frame around the screens.
 *
 * It keeps the sample matter's state in this browser tab (sessionStorage), so
 * a reload continues where the visitor was and closing the tab forgets it.
 */

const KEY = "ms-portal-sample";
const ICON: Record<ViewId, LucideIcon> = {
  overview: LayoutGrid,
  meetings: CalendarDays,
  documents: FileText,
  review: BookOpen,
  messages: MessageSquare,
  fees: Receipt,
  connections: ArrowLeftRight,
  session: ShieldCheck,
  help: CircleHelp,
  permission: KeyRound,
  timelines: GitCompareArrows,
  record: FileSearch,
  successor: HandHeart,
  funding: Shield,
  checkin: CalendarClock,
};

/** How long the sample "team review" of the replacement copy takes. */
const REVIEW_MS = 2600;

export default function PortalApp() {
  const [state, setState] = useState<PortalState>(START);
  const [view, setView] = useState<ViewId>("fees");
  const [ready, setReady] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [bell, setBell] = useState(false);
  const bellBox = useRef<HTMLDivElement>(null);

  // The newest state, readable straight after a change: accepting the engagement and
  // opening the overview happen in one click, and the second must see the first.
  const latest = useRef<PortalState>(START);

  const dispatch = useCallback((action: PortalAction) => {
    latest.current = portalReducer(latest.current, action);
    setState(latest.current);
  }, []);

  // Pick up where this tab left off. The address can name a screen: /portal/sample/#documents
  useEffect(() => {
    let saved = START;
    try {
      saved = parsePortal(JSON.parse(window.sessionStorage.getItem(KEY) ?? "null"));
    } catch {
      /* nothing kept, or storage is closed: start from the invitation */
    }
    const asked = window.location.hash.slice(1);
    latest.current = saved;
    setState(saved);
    setView(isView(asked) && canOpen(saved, asked) ? asked : homeView(saved));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* a private window may refuse storage; the sample then lasts for this page only */
    }
  }, [state, ready]);

  // The sample team "reviews" the replacement copy a moment after it arrives.
  useEffect(() => {
    if (state.deed !== "received") return;
    const timer = window.setTimeout(() => dispatch({ type: "deed-reviewed" }), REVIEW_MS);
    return () => window.clearTimeout(timer);
  }, [state.deed, dispatch]);

  // The sample attorney "reads" the bank's letter a moment after it arrives. The letter alone verifies nothing.
  useEffect(() => {
    if (state.bank !== "received") return;
    const timer = window.setTimeout(() => dispatch({ type: "bank-verified" }), REVIEW_MS);
    return () => window.clearTimeout(timer);
  }, [state.bank, dispatch]);

  const go = useCallback((next: ViewId) => {
    const target = canOpen(latest.current, next) ? next : homeView(latest.current);
    setView(target);
    // Each screen gets its own step in the history, so Back returns to the screen before.
    if (window.location.hash !== `#${target}`) window.history.pushState(null, "", `#${target}`);
    setSwitcher(false);
    setBell(false);
    window.scrollTo({ top: 0 });
    window.requestAnimationFrame(() => document.getElementById("portal-title")?.focus({ preventScroll: true }));
  }, []);

  // Back, Forward and a hand-edited address all change the screen.
  useEffect(() => {
    const sync = () => {
      const asked = window.location.hash.slice(1);
      setView(isView(asked) && canOpen(latest.current, asked) ? asked : homeView(latest.current));
      setSwitcher(false);
      setBell(false);
    };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  // Ctrl K (Cmd K on a Mac) opens the list of screens.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSwitcher((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The notification list closes on Escape or a click outside it.
  useEffect(() => {
    if (!bell) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBell(false);
    const onDown = (e: MouseEvent) => !bellBox.current?.contains(e.target as Node) && setBell(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [bell]);

  const step = nextStep(state);
  const props = { state, dispatch, go };
  const main = VIEWS.filter((v) => !v.foot);
  const foot = VIEWS.filter((v) => v.foot);

  const navButton = (v: (typeof VIEWS)[number], compact = false) => {
    const Icon = ICON[v.id];
    const open = canOpen(state, v.id);
    // A screen opened from another keeps the menu entry it came from lit.
    const current = parentOf(view) === v.id;
    return (
      <button
        key={v.id}
        type="button"
        onClick={() => go(v.id)}
        disabled={!open}
        aria-current={current ? "page" : undefined}
        title={open ? undefined : "Opens after the engagement is accepted"}
        className={
          compact
            ? `inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[0.92rem] font-semibold transition-colors disabled:opacity-40 ${
                current ? "bg-navy-900 text-white" : "bg-white text-navy-900 hover:bg-navy-900/5"
              }`
            : `flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[0.95rem] font-medium transition-colors disabled:opacity-40 ${
                current ? "bg-white/10 text-gold-300" : "text-white/85 hover:bg-white/5 hover:text-white disabled:hover:bg-transparent"
              }`
        }
      >
        <Icon size={compact ? 16 : 18} strokeWidth={1.7} aria-hidden className="shrink-0" />
        <span className="flex-1">{v.label}</span>
        {!open && !compact && <Lock size={13} aria-hidden className="shrink-0 opacity-70" />}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#f2f0ea] lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <a href="#portal-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:font-semibold focus:text-navy-900 focus:shadow-card">
        Skip to the matter
      </a>

      <aside className="hidden text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto" style={{ background: "linear-gradient(185deg, #071223 0%, #0b1a2e 52%, #123049 100%)" }}>
        <Link href="/portal/" className="block px-6 pb-7 pt-7 text-white no-underline">
          <span className="block font-serif text-[1.55rem] leading-none">
            Milestone <em className="italic text-gold-300">Law</em>
          </span>
          <span className="mt-2 block text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-gold-300">Client portal</span>
        </Link>
        <nav aria-label="Portal" className="flex-1 space-y-1 px-3">
          {main.map((v) => navButton(v))}
          <div className="!mt-6 border-t border-white/10 pt-5">{foot.map((v) => navButton(v))}</div>
        </nav>
        <p className="px-6 pb-6 pt-4 text-[0.8rem] leading-relaxed text-white/55">Preview on a sample matter. Fictional people; nothing is saved or sent.</p>
      </aside>

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-5 sm:px-8 lg:px-10">
          <p className="hidden text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-gold-700 lg:block">{SITE.shortName}</p>
          <Link href="/portal/" className="text-navy-900 no-underline lg:hidden">
            <span className="block font-serif text-[1.4rem] leading-none">
              Milestone <em className="italic text-gold-700">Law</em>
            </span>
            <span className="mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-gold-700">Client portal</span>
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button type="button" onClick={() => setSwitcher(true)} aria-keyshortcuts="Control+K" className="flex h-11 items-center gap-2 rounded-full px-3 text-[0.92rem] font-medium text-ink-900 transition-colors hover:bg-navy-900/5">
              <Search size={18} aria-hidden />
              <span className="hidden sm:inline">Search</span>
              <span className="kbd hidden md:inline-flex">Ctrl K</span>
            </button>
            <div ref={bellBox} className="relative">
              <button type="button" onClick={() => setBell((v) => !v)} aria-expanded={bell} aria-label={step.yours ? "Notifications: one thing needs you" : "Notifications"} className="relative grid h-11 w-11 place-items-center rounded-full text-ink-900 transition-colors hover:bg-navy-900/5">
                <Bell size={18} aria-hidden />
                {step.yours && <span aria-hidden className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-[#f2f0ea] bg-gold-500" />}
              </button>
              {bell && (
                <div className="rise absolute right-0 top-12 z-40 w-[min(22rem,calc(100vw-2.5rem))] rounded-2xl border border-navy-900/10 bg-white p-2 shadow-2xl">
                  <button type="button" onClick={() => go(step.view)} className="block w-full rounded-xl px-4 py-3 text-left transition-colors hover:bg-ivory-50">
                    <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-gold-700">{step.yours ? "Needs you" : "With the office"}</span>
                    <span className="mt-0.5 block font-semibold text-navy-900">{step.title}</span>
                  </button>
                  {activity(state)
                    .slice(0, 2)
                    .map((a) => (
                      <button key={a.id} type="button" onClick={() => go(a.view)} className="block w-full rounded-xl px-4 py-3 text-left transition-colors hover:bg-ivory-50">
                        <span className="block font-semibold text-navy-900">{a.title}</span>
                        <span className="block text-[0.92rem] text-ink-500">{a.sub}</span>
                      </button>
                    ))}
                </div>
              )}
            </div>
            <button type="button" onClick={() => go("session")} className="flex h-11 items-center gap-2.5 rounded-full pl-1.5 pr-3 text-[0.92rem] font-medium text-ink-900 transition-colors hover:bg-navy-900/5" aria-label={`${SAMPLE.client.name}, sample client: session`}>
              <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-navy-900 text-xs font-semibold text-white">
                {SAMPLE.client.initials}
              </span>
              <span className="hidden sm:inline">{SAMPLE.client.name}</span>
            </button>
          </div>
        </div>

        <nav aria-label="Portal" className="flex gap-2 overflow-x-auto px-5 pb-3 pt-2 sm:px-8 lg:hidden">
          {VIEWS.map((v) => navButton(v, true))}
        </nav>

        <div id="portal-content" className="mx-auto max-w-[1120px] px-5 pb-16 pt-4 sm:px-8 lg:px-10 lg:pb-24">
          <p className="mb-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl bg-teal-100 px-5 py-3 text-[0.93rem] text-teal-700">
            <span>
              <strong className="font-semibold">Preview.</strong> A sample matter with fictional people. Nothing you do here is saved or sent to the firm.
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
              onClick={() => {
                dispatch({ type: "reset" });
                go("fees");
              }}
            >
              <RotateCcw size={14} aria-hidden />
              Start again
            </button>
          </p>

          {/* Each screen is keyed so its entrance plays when the screen changes. */}
          <div key={view}>
            {view === "overview" && <OverviewView {...props} />}
            {view === "meetings" && <MeetingsView {...props} />}
            {view === "documents" && <DocumentsView {...props} />}
            {view === "review" && <ReviewView {...props} />}
            {view === "messages" && <MessagesView {...props} />}
            {view === "fees" && <EngagementView {...props} />}
            {view === "connections" && <ConnectionsView {...props} />}
            {view === "permission" && <PermissionView {...props} />}
            {view === "timelines" && <TimelinesView {...props} />}
            {view === "record" && <RecordView {...props} />}
            {view === "successor" && <SuccessorView {...props} />}
            {view === "funding" && <FundingView {...props} />}
            {view === "checkin" && <CheckinView {...props} />}
            {view === "session" && <SessionView {...props} />}
            {view === "help" && <HelpView />}
          </div>
        </div>
      </div>

      {switcher && (
        <Dialog title="Go to" onClose={() => setSwitcher(false)}>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {[...VIEWS, ...SUBVIEWS].map((v) => {
              const Icon = ICON[v.id];
              const open = canOpen(state, v.id);
              return (
                <button key={v.id} type="button" disabled={!open} onClick={() => go(v.id)} className="flex items-center gap-3 rounded-xl px-4 py-3 text-left font-semibold text-navy-900 transition-colors hover:bg-ivory-50 disabled:opacity-40">
                  <span aria-hidden className="tile !h-10 !w-10">
                    <Icon size={18} strokeWidth={1.7} />
                  </span>
                  <span className="flex-1">{v.label}</span>
                  {!open && <Lock size={14} aria-hidden className="text-ink-400" />}
                </button>
              );
            })}
          </div>
        </Dialog>
      )}
    </div>
  );
}
