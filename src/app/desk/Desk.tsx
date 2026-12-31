"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, CircleAlert, CircleCheck, LogOut, Phone, PhoneCall, RefreshCw, ShieldCheck } from "lucide-react";
import Link from "next/link";
import DayGrid from "@/app/desk/DayGrid";
import type { CallOutcome, DeskAppointment, DeskBlock, DeskCalendar, DeskCallback, DeskClosure, DeskFailedNotice, DeskPastCall, DeskResource } from "@/lib/scheduler/desk-types";
import { DESK_MENU } from "@/lib/practice-desk";
import { dateKey, localToUtc } from "@/lib/scheduler/time";

/**
 * The staff desk: today at the firm.
 *
 * Every item has an owner, an age and one action. The page holds nothing
 * until a member of staff signs in with the link emailed to their address,
 * and it asks the server again for everything it shows.
 */

const TZ = "America/New_York";
const TOPIC: Record<string, string> = { "wills-trusts": "Wills and trusts", "real-estate": "Real estate", "deed-review": "Deed review", "help-me-choose": "Not sure yet" };
const LANGUAGE: Record<string, string> = { en: "English", ru: "Russian", uk: "Ukrainian" };

interface Overview {
  staff: string;
  now: number;
  calendar: DeskCalendar;
  appointments: DeskAppointment[];
  callbacks: DeskCallback[];
  failedNotices: DeskFailedNotice[];
  officeFailed: number;
  resources: DeskResource[];
  blocks: DeskBlock[];
  closures: DeskClosure[];
}

type View = "checking" | "unavailable" | "signed-out" | "link-sent" | "signed-in";

const time = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(ms);
const day = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "long", month: "long", day: "numeric" }).format(ms);
const shortDay = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, weekday: "short", month: "short", day: "numeric" }).format(ms);

function age(from: number, now: number): string {
  const minutes = Math.max(0, Math.round((now - from) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

async function api(action: string, body?: unknown) {
  try {
    const response = await fetch(
      `/api/desk/${action}/`,
      body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    );
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as Record<string, unknown> };
  }
}

const field = "w-full rounded-xl border border-white/20 bg-white/[0.06] px-3.5 py-2.5 text-white placeholder:text-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-300";
const smallButton = "rounded-full border border-white/25 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:border-white/70 disabled:opacity-40";
const card = "rounded-3xl border border-white/12 bg-white/[0.045] p-6 sm:p-7";

/** What staff see on a call once it is marked. */
const OUTCOME: Record<CallOutcome, { label: string; tone: string }> = {
  held: { label: "Held", tone: "bg-teal-300/15 text-teal-300" },
  engaged: { label: "Engaged", tone: "bg-gold-300/20 text-gold-200" },
  missed: { label: "Missed", tone: "bg-white/10 text-white/75" },
};

export default function Desk() {
  const [view, setView] = useState<View>("checking");
  const [demo, setDemo] = useState(false);
  const [email, setEmail] = useState("");
  const [demoLink, setDemoLink] = useState("");
  const [notice, setNotice] = useState("");
  const [data, setData] = useState<Overview | null>(null);
  /** Calls whose time has passed. Null while the database cannot list them (before its outcome functions are in place). */
  const [past, setPast] = useState<DeskPastCall[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);
  const [block, setBlock] = useState({ resourceId: "", date: "", from: "09:00", to: "17:00", note: "" });
  const [closure, setClosure] = useState({ date: "", reason: "" });
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    const [result, earlier] = await Promise.all([api("overview"), api("past")]);
    setPast(earlier.ok && Array.isArray(earlier.data.calls) ? (earlier.data.calls as DeskPastCall[]) : null);
    if (result.ok) {
      setData(result.data as unknown as Overview);
      setLoadedAt(Date.now());
      setView("signed-in");
    } else if (result.status === 401) {
      setData(null);
      setView("signed-out");
    } else {
      setNotice("The desk could not be loaded just now. Your bookings are safe; try Refresh in a moment.");
    }
  }, []);

  // On arrival: finish a sign-in link if the address carries one, otherwise see whether we are signed in.
  useEffect(() => {
    void (async () => {
      const hash = window.location.hash;
      const token = hash.startsWith("#signin=") ? hash.slice("#signin=".length) : "";
      // Take the token out of the address bar and this history entry before anything else.
      if (token) window.history.replaceState(null, "", window.location.pathname);
      const status = await api("status");
      setDemo(status.data.demo === true);
      if (!status.ok || status.data.available !== true) return setView("unavailable");
      if (token) {
        const signed = await api("session", { token });
        if (!signed.ok) {
          setNotice("That sign-in link has expired, or was opened in a different browser from the one that asked for it. Ask for a new one here.");
          return setView("signed-out");
        }
      } else if (!status.data.staff) {
        return setView("signed-out");
      }
      await load();
    })();
  }, [load]);

  // Keep the desk fresh while it is open and in front.
  useEffect(() => {
    if (view !== "signed-in") return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => clearInterval(timer);
  }, [view, load]);

  useEffect(() => {
    if (view === "signed-in" || view === "link-sent") heading.current?.focus();
  }, [view]);

  async function askForLink(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    setBusy(true);
    const result = await api("signin", { email });
    setBusy(false);
    if (result.ok) {
      setDemoLink(typeof result.data.demoLink === "string" ? result.data.demoLink : "");
      setView("link-sent");
    } else if (result.status === 429) {
      setNotice(String(result.data.message ?? "Too many requests. Please wait a few minutes."));
    } else if (result.data.field === "email") {
      setNotice("That email address does not look right.");
    } else {
      setNotice("The link could not be sent just now. Please try again in a minute.");
    }
  }

  async function act(action: string, body: unknown, clash?: (refs: string[], reason: string) => string) {
    setNotice("");
    setBusy(true);
    const result = await api(action, body);
    setBusy(false);
    if (result.status === 401) return setView("signed-out");
    if (!result.ok) {
      const refs = Array.isArray(result.data.refs) ? (result.data.refs as string[]) : [];
      setNotice(clash ? clash(refs, String(result.data.error ?? "")) : "That could not be done. Refresh and try again.");
    } else if (action === "closure" && Array.isArray(result.data.booked) && result.data.booked.length > 0) {
      setNotice(`The date is closed to new bookings. Already booked that day and still on the calendar: ${(result.data.booked as string[]).join(", ")}. Please phone them.`);
    }
    await load();
    return result.ok;
  }

  /** Why a mark was refused, in words staff can act on. */
  const outcomeClash = (_refs: string[], reason: string) =>
    reason === "not-yet"
      ? "That call has not happened yet, so it cannot be marked."
      : reason === "cancelled"
        ? "That call was cancelled, so it has no outcome."
        : "That call could not be marked. Refresh and try again.";

  /** Why a block was refused, in words staff can act on. */
  const blockClash = (refs: string[], reason: string) =>
    reason === "has-booking"
      ? `${refs.join(", ")} ${refs.length === 1 ? "is" : "are"} booked in that time. Phone ${refs.length === 1 ? "that person" : "those people"} and move the call first; nothing was blocked.`
      : reason === "held"
        ? "A visitor is holding a time inside that period right now, or it overlaps time already blocked. Try again in a few minutes."
        : "That time could not be blocked. Check the date and times.";

  async function submitBlock(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    const resourceId = block.resourceId || data.resources[0]?.id || "";
    const [y, m, d] = block.date.split("-").map(Number);
    const [fh, fm] = block.from.split(":").map(Number);
    const [th, tm] = block.to.split(":").map(Number);
    if (!resourceId || !y || !m || !d || [fh, fm, th, tm].some((n) => Number.isNaN(n))) return setNotice("Choose a date, a start time and an end time.");
    const start = localToUtc(y, m, d, fh, fm, TZ);
    const end = localToUtc(y, m, d, th, tm, TZ);
    if (end <= start) return setNotice("The end time must be after the start time.");
    const done = await act("block", { resourceId, start, end, note: block.note }, blockClash);
    if (done) setBlock((b) => ({ ...b, note: "" }));
  }

  // ── Before sign-in ────────────────────────────────────────────────────
  if (view !== "signed-in" || !data) {
    return (
      <div className="container-site flex min-h-[70vh] flex-col justify-center py-16">
        <p className="eyebrow">
          Practice desk
          <span aria-hidden className="sep">/</span>
          Staff only
        </p>
        <h1 ref={heading} tabIndex={-1} className="display mt-5 outline-none">
          Today at <em>the firm.</em>
        </h1>
        <div className={`${card} mt-10 max-w-xl`}>
          {view === "checking" && <p className="text-white/70">Checking…</p>}
          {view === "unavailable" && (
            <>
              <p className="font-serif text-[1.7rem] leading-tight">The desk is not switched on yet.</p>
              <p className="mt-3 leading-relaxed text-white/70">
                It opens once this site is connected to its database and can send email. Until then the office works from the phone as usual.
              </p>
            </>
          )}
          {view === "signed-out" && (
            <form onSubmit={askForLink} noValidate>
              <p className="font-serif text-[1.7rem] leading-tight">Sign in with your work email.</p>
              <p className="mt-3 leading-relaxed text-white/70">There is no password. We email you a link that works for 15 minutes, in this browser only.</p>
              <label className="mt-6 block text-sm font-semibold text-white">
                Work email
                <input className={`${field} mt-2 font-normal`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              {demo && <p className="mt-3 text-sm text-gold-300">Demonstration: use staff@example.com. No email is sent; the link appears here.</p>}
              <button type="submit" className="btn-gold mt-6" disabled={busy}>
                Email me a sign-in link
              </button>
            </form>
          )}
          {view === "link-sent" && (
            <>
              <p className="font-serif text-[1.7rem] leading-tight">Check your inbox.</p>
              <p className="mt-3 leading-relaxed text-white/70">
                If that address is on the staff list, a sign-in link is on its way. Open it in this browser within 15 minutes.
              </p>
              {demoLink && (
                <button
                  type="button"
                  className="btn-gold mt-6"
                  onClick={() => {
                    // The same journey as the emailed link: arrive at the desk with the token in the address.
                    window.location.hash = demoLink.split("#")[1] ?? "";
                    window.location.reload();
                  }}
                >
                  Open the demonstration link
                </button>
              )}
              <button type="button" className="link-quiet mt-6 block" onClick={() => setView("signed-out")}>
                Use a different address
              </button>
            </>
          )}
          <p role="status" aria-live="polite" className={`mt-5 text-[0.97rem] text-amber-100 ${notice ? "" : "hidden"}`}>
            {notice}
          </p>
        </div>

        {/* The desk's other screens hold no client's details, so they open without signing in. */}
        <nav aria-label="Working screens" className="mt-8 max-w-xl">
          <p className="eyebrow">Working screens</p>
          <p className="mt-2 text-[0.97rem] leading-relaxed text-white/65">These hold sample figures or the website&apos;s own settings, and no client&apos;s details.</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {DESK_MENU.filter((m) => m.id !== "today").map((m) => (
              <a key={m.id} href={m.href} className={`${smallButton} no-underline`}>
                {m.label}
              </a>
            ))}
          </div>
        </nav>
      </div>
    );
  }

  // ── The desk ──────────────────────────────────────────────────────────
  const now = data.now;
  const today = dateKey(now, TZ);
  const queue = data.callbacks.filter((k) => k.status !== "done");
  const done = data.callbacks.filter((k) => k.status === "done");
  const ahead = data.appointments.filter((a) => a.status === "confirmed");
  const cancelled = data.appointments.filter((a) => a.status === "cancelled");
  const todays = ahead.filter((a) => dateKey(a.start, TZ) === today);
  const next = ahead.find((a) => a.start >= now);
  const stale = data.resources.filter((r) => r.syncState !== "ok" || !r.active);
  const trouble = stale.length + data.failedNotices.length + (data.officeFailed > 0 ? 1 : 0);
  const days = Array.from(new Set(ahead.map((a) => dateKey(a.start, TZ))));
  const unmarked = (past ?? []).filter((c) => c.outcome === null);
  const marked = (past ?? []).filter((c) => c.outcome !== null);

  return (
    <div className="container-site py-12 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">
            Practice desk
            <span aria-hidden className="sep">/</span>
            Staff only
          </p>
          <h1 ref={heading} tabIndex={-1} className="display mt-4 outline-none">
            Today at <em>the firm.</em>
          </h1>
          <p className="mt-3 text-white/65">{day(now)} · times are Eastern</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-white/70">
          <span className="flex items-center gap-2">
            <ShieldCheck size={16} aria-hidden className="text-teal-300" />
            {data.staff}
          </span>
          {DESK_MENU.filter((m) => m.id !== "today").map((m) => (
            <a key={m.id} href={m.href} className={`${smallButton} no-underline`}>
              {m.label}
            </a>
          ))}
          <button type="button" className={smallButton} onClick={() => void load()} disabled={busy}>
            <RefreshCw size={14} aria-hidden className="mr-1.5 inline" />
            Refresh
          </button>
          <button type="button" className={smallButton} onClick={async () => { await api("signout", {}); setData(null); setView("signed-out"); }}>
            <LogOut size={14} aria-hidden className="mr-1.5 inline" />
            Sign out
          </button>
        </div>
      </div>

      <p role="status" aria-live="polite" className={`mt-6 rounded-2xl border border-gold-300/40 bg-gold-300/10 px-5 py-4 text-[0.97rem] text-gold-200 ${notice ? "" : "hidden"}`}>
        {notice}
      </p>

      {/* Three numbers */}
      <div className="mt-8 grid gap-5 md:grid-cols-3">
        <section className={card} aria-label="Call queue">
          <p className="eyebrow">Call queue</p>
          <p className="mt-3 font-serif text-[4rem] leading-none">{queue.length}</p>
          <p className="mt-3 text-white/70">
            {queue.length === 0 ? "Nobody is waiting for a callback." : `Longest wait: ${age(Math.min(...queue.map((k) => k.createdAt)), now)}`}
          </p>
        </section>
        <section className={card} aria-label="Calls today">
          <p className="eyebrow">Calls today</p>
          <p className="mt-3 font-serif text-[4rem] leading-none">{todays.length}</p>
          <p className="mt-3 text-white/70">{next ? `Next: ${shortDay(next.start)}, ${time(next.start)}` : "No calls ahead."}</p>
        </section>
        <section className={card} aria-label="Calendar health">
          <p className="eyebrow">Calendar health</p>
          <p className="mt-3 flex items-center gap-3 font-serif text-[2.6rem] leading-none">
            {trouble === 0 ? <CircleCheck size={34} aria-hidden className="text-teal-300" /> : <CircleAlert size={34} aria-hidden className="text-gold-300" />}
            {trouble === 0 ? "All clear" : `${trouble} to check`}
          </p>
          <p className="mt-4 text-white/70">
            {stale.length > 0
              ? "Online times are paused for a call line."
              : data.failedNotices.length > 0
                ? "An email did not reach a client. Verify by phone."
                : data.officeFailed > 0
                  ? "A notice to the office could not be delivered."
                  : `${data.resources.length} call ${data.resources.length === 1 ? "line" : "lines"} open for booking.`}
          </p>
        </section>
      </div>

      {/* Callback queue */}
      <section className="mt-10" aria-labelledby="desk-queue">
        <h2 id="desk-queue" className="font-serif text-[2rem]">
          Callback queue
        </h2>
        {queue.length === 0 ? (
          <p className="mt-3 text-white/60">Nothing waiting.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {queue.map((k) => (
              <li key={k.ref} className={`${card} !p-5 flex flex-wrap items-center gap-x-6 gap-y-3`}>
                <span className="min-w-[4.5rem] font-serif text-[1.5rem] text-gold-300">{k.ref.replace("-", "–")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.05rem] font-semibold">{k.firstName}</span>
                  <span className="block text-white/70">
                    {TOPIC[k.topic] ?? k.topic}
                    {k.language !== "en" && ` · ${LANGUAGE[k.language] ?? k.language} requested`}
                  </span>
                </span>
                <a href={`tel:${k.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 font-semibold text-white no-underline hover:text-gold-300">
                  <Phone size={16} aria-hidden />
                  {k.phone}
                </a>
                <span className="text-sm text-white/65">
                  {age(k.createdAt, now)} waiting · {k.owner ? `with ${k.owner}` : "unassigned"}
                </span>
                <span className="flex gap-2">
                  {k.status === "open" ? (
                    <button type="button" className={smallButton} disabled={busy} aria-label={`Take ${k.ref}`} onClick={() => void act("callback", { ref: k.ref, action: "take" })}>
                      Take it
                    </button>
                  ) : (
                    <button type="button" className={smallButton} disabled={busy} aria-label={`Put ${k.ref} back in the queue`} onClick={() => void act("callback", { ref: k.ref, action: "reopen" })}>
                      Put back
                    </button>
                  )}
                  <button type="button" className={`${smallButton} !border-teal-300/60 !text-teal-300`} disabled={busy} aria-label={`Mark ${k.ref} done`} onClick={() => void act("callback", { ref: k.ref, action: "done" })}>
                    Done
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {done.length > 0 && <p className="mt-3 text-sm text-white/50">Done in the last two days: {done.map((k) => k.ref).join(", ")}</p>}
      </section>

      {/* Needs a phone call */}
      {data.failedNotices.length > 0 && (
        <section className="mt-10" aria-labelledby="desk-failed">
          <h2 id="desk-failed" className="font-serif text-[2rem]">
            Verify by phone
          </h2>
          <p className="mt-2 text-white/65">These clients&apos; emails could not be delivered after several tries.</p>
          <ul className="mt-4 space-y-3">
            {data.failedNotices.map((f, i) => (
              <li key={`${f.ref}-${f.kind}-${i}`} className={`${card} !p-5 flex flex-wrap items-center gap-x-6 gap-y-2`}>
                <span className="font-serif text-[1.4rem] text-gold-300">{f.ref.replace("-", " · ")}</span>
                <span className="flex-1 font-semibold">{f.firstName}</span>
                <a href={`tel:${f.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 font-semibold text-white no-underline hover:text-gold-300">
                  <PhoneCall size={16} aria-hidden />
                  {f.phone}
                </a>
                <span className="text-sm text-white/65">
                  Call on {shortDay(f.start)}, {time(f.start)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Calls ahead */}
      <section className="mt-10" aria-labelledby="desk-calls">
        <h2 id="desk-calls" className="font-serif text-[2rem]">
          Calls ahead
        </h2>
        {ahead.length === 0 && <p className="mt-3 text-white/60">No calls booked in the next two weeks.</p>}
        {days.map((key) => {
          const list = ahead.filter((a) => dateKey(a.start, TZ) === key);
          return (
            <div key={key} className="mt-5">
              <h3 className="font-sans text-[0.78rem] font-bold uppercase tracking-[0.2em] text-gold-300">
                {key === today ? "Today · " : ""}
                {day(list[0].start)}
              </h3>
              <ul className="mt-3 space-y-3">
                {list.map((a) => (
                  <li key={a.ref} className={`${card} !p-5 grid gap-x-6 gap-y-2 sm:grid-cols-[6.5rem_1fr_auto] sm:items-center ${a.start < now ? "opacity-60" : ""}`}>
                    <span className="font-serif text-[1.7rem] leading-none">{time(a.start)}</span>
                    <span className="min-w-0">
                      <span className="block text-[1.05rem] font-semibold">
                        {a.firstName} {a.lastName}
                        <span className="ml-3 text-sm font-normal text-white/55">{a.ref.replace("-", " · ")}</span>
                      </span>
                      <span className="block break-words text-white/70">
                        {TOPIC[a.topic] ?? a.topic} · {a.email}
                      </span>
                      {a.language !== "en" && (
                        <span className="mt-1.5 inline-flex rounded-full bg-gold-300/15 px-3 py-1 text-sm font-semibold text-gold-200">
                          {LANGUAGE[a.language] ?? a.language} requested · check staffing
                        </span>
                      )}
                    </span>
                    <a href={`tel:${a.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 font-semibold text-white no-underline hover:text-gold-300">
                      <Phone size={16} aria-hidden />
                      {a.phone}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        {cancelled.length > 0 && (
          <p className="mt-5 text-sm text-white/50">
            Cancelled in the last two days: {cancelled.map((a) => `${a.ref} (${shortDay(a.start)}, ${time(a.start)})`).join("; ")}
          </p>
        )}
      </section>

      {/* After the call: what became of it. This is where the Insights funnel gets its last two steps. */}
      {past !== null && (
        <section id="desk-outcomes" className="mt-10 scroll-mt-28" aria-labelledby="desk-after">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="desk-after" className="font-serif text-[2rem]">
              After the call
            </h2>
            <Link href="/desk/insights/" className="link-quiet text-[0.95rem]">
              See what these add up to
            </Link>
          </div>
          <p className="mt-2 max-w-3xl text-white/65">
            Mark each call once its time has passed: held, or missed. If the caller later engages the firm, mark it engaged. Only these marks tell the firm how many booked calls actually happen.
          </p>
          {past.length === 0 && <p className="mt-3 text-white/60">No calls in the last 30 days.</p>}
          {unmarked.length > 0 && (
            <>
              <h3 className="mt-5 font-sans text-[0.78rem] font-bold uppercase tracking-[0.2em] text-gold-300">
                To mark · {unmarked.length}
              </h3>
              <ul className="mt-3 space-y-3">
                {unmarked.map((c) => (
                  <li key={c.ref} className={`${card} !p-5 grid gap-x-6 gap-y-3 sm:grid-cols-[9.5rem_1fr_auto] sm:items-center`}>
                    <span className="text-white/80">
                      <span className="block font-serif text-[1.35rem] leading-none text-white">{shortDay(c.start)}</span>
                      <span className="mt-1 block text-sm">{time(c.start)}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[1.05rem] font-semibold">
                        {c.firstName} {c.lastName}
                        <span className="ml-3 text-sm font-normal text-white/55">{c.ref.replace("-", " · ")}</span>
                      </span>
                      <span className="block text-white/70">{TOPIC[c.topic] ?? c.topic}</span>
                    </span>
                    <span className="flex flex-wrap gap-2">
                      <button type="button" className={`${smallButton} !border-teal-300/60 !text-teal-300`} disabled={busy} aria-label={`Mark ${c.ref} held`} onClick={() => void act("outcome", { ref: c.ref, outcome: "held" }, outcomeClash)}>
                        Held
                      </button>
                      <button type="button" className={smallButton} disabled={busy} aria-label={`Mark ${c.ref} missed`} onClick={() => void act("outcome", { ref: c.ref, outcome: "missed" }, outcomeClash)}>
                        Missed
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {marked.length > 0 && (
            <>
              <h3 className="mt-6 font-sans text-[0.78rem] font-bold uppercase tracking-[0.2em] text-gold-300">Marked · last 30 days</h3>
              <ul className="mt-3 space-y-2">
                {marked.map((c) => {
                  const mark = OUTCOME[c.outcome as CallOutcome];
                  return (
                    <li key={c.ref} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-3">
                      <span className={`inline-flex min-w-[5.5rem] justify-center rounded-full px-3 py-1 text-sm font-semibold ${mark.tone}`}>{mark.label}</span>
                      <span className="min-w-0 flex-1 basis-56">
                        <span className="font-semibold">
                          {c.firstName} {c.lastName}
                        </span>
                        <span className="ml-3 text-sm text-white/55">
                          {c.ref.replace("-", " · ")} · {shortDay(c.start)}, {time(c.start)}
                        </span>
                        {c.outcomeBy && <span className="block text-sm text-white/50">Marked by {c.outcomeBy}</span>}
                      </span>
                      <span className="flex flex-wrap gap-2">
                        {c.outcome === "held" && (
                          <button type="button" className={`${smallButton} !border-gold-300/60 !text-gold-200`} disabled={busy} aria-label={`Mark ${c.ref} engaged`} onClick={() => void act("outcome", { ref: c.ref, outcome: "engaged" }, outcomeClash)}>
                            Engaged
                          </button>
                        )}
                        {c.outcome === "engaged" && (
                          <button type="button" className={smallButton} disabled={busy} aria-label={`Change ${c.ref} back to held`} onClick={() => void act("outcome", { ref: c.ref, outcome: "held" }, outcomeClash)}>
                            Back to held
                          </button>
                        )}
                        <button type="button" className={smallButton} disabled={busy} aria-label={`Clear the mark on ${c.ref}`} onClick={() => void act("outcome", { ref: c.ref, outcome: "clear" }, outcomeClash)}>
                          Clear
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      {/* One day on one line: click a time to block it or open it again. */}
      <DayGrid
        data={data}
        busy={busy}
        onBlock={(resourceId, start, end) => void act("block", { resourceId, start, end, note: "" }, blockClash)}
        onUnblock={(id) => void act("unblock", { id })}
      />

      {/* Time off the calendar */}
      <section className="mt-5 grid gap-5 lg:grid-cols-2" aria-label="Time off the calendar">
        <div className={card}>
          <h2 className="flex items-center gap-3 font-serif text-[1.7rem]">
            <CalendarClock size={24} aria-hidden className="text-teal-300" />
            Block a longer stretch
          </h2>
          <p className="mt-2 text-white/65">Takes those hours off the booking page. It never displaces a call already booked.</p>
          <form onSubmit={submitBlock} className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="text-sm font-semibold sm:col-span-3">
              Date
              <input className={`${field} mt-1.5 font-normal`} type="date" min={today} value={block.date} onChange={(e) => setBlock({ ...block, date: e.target.value })} required />
            </label>
            <label className="text-sm font-semibold">
              From
              <input className={`${field} mt-1.5 font-normal`} type="time" step={1800} value={block.from} onChange={(e) => setBlock({ ...block, from: e.target.value })} required />
            </label>
            <label className="text-sm font-semibold">
              To
              <input className={`${field} mt-1.5 font-normal`} type="time" step={1800} value={block.to} onChange={(e) => setBlock({ ...block, to: e.target.value })} required />
            </label>
            {data.resources.length > 1 && (
              <label className="text-sm font-semibold">
                Call line
                <select className={`${field} mt-1.5 font-normal`} value={block.resourceId || data.resources[0].id} onChange={(e) => setBlock({ ...block, resourceId: e.target.value })}>
                  {data.resources.map((r) => (
                    <option key={r.id} value={r.id} className="text-ink-900">
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-sm font-semibold sm:col-span-3">
              Note (staff only)
              <input className={`${field} mt-1.5 font-normal`} maxLength={200} value={block.note} onChange={(e) => setBlock({ ...block, note: e.target.value })} placeholder="Court, out of office" />
            </label>
            <button type="submit" className="btn-gold btn-sm sm:col-span-3 sm:justify-self-start" disabled={busy}>
              Block this time
            </button>
          </form>
          {data.blocks.length > 0 && (
            <ul className="mt-6 space-y-2">
              {data.blocks.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <span>
                    <span className="font-semibold">
                      {shortDay(b.start)}, {time(b.start)} to {time(b.end)}
                    </span>
                    {b.note && <span className="ml-2 text-white/60">{b.note}</span>}
                  </span>
                  <button type="button" className={smallButton} disabled={busy} onClick={() => void act("unblock", { id: b.id })}>
                    Unblock
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={card}>
          <h2 className="font-serif text-[1.7rem]">Closed dates</h2>
          <p className="mt-2 text-white/65">A closed date offers no times online. Calls already booked that day stay booked.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!closure.date) return setNotice("Choose the date to close.");
              void act("closure", { date: closure.date, reason: closure.reason }).then((ok) => ok && setClosure({ date: "", reason: "" }));
            }}
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <label className="text-sm font-semibold">
              Date
              <input className={`${field} mt-1.5 font-normal`} type="date" min={today} value={closure.date} onChange={(e) => setClosure({ ...closure, date: e.target.value })} required />
            </label>
            <label className="text-sm font-semibold">
              Reason (staff only)
              <input className={`${field} mt-1.5 font-normal`} maxLength={120} value={closure.reason} onChange={(e) => setClosure({ ...closure, reason: e.target.value })} placeholder="Holiday" />
            </label>
            <button type="submit" className="btn-gold btn-sm sm:justify-self-start" disabled={busy}>
              Close this date
            </button>
          </form>
          <ul className="mt-6 space-y-2">
            {data.closures.length === 0 && <li className="text-white/60">No closed dates ahead.</li>}
            {data.closures.map((c) => (
              <li key={c.date} className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <span>
                  <span className="font-semibold">{new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(Date.parse(`${c.date}T12:00:00Z`))}</span>
                  {c.reason && <span className="ml-2 text-white/60">{c.reason}</span>}
                </span>
                <button type="button" className={smallButton} disabled={busy} onClick={() => void act("closure", { date: c.date, remove: true })}>
                  Open again
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <p className="mt-8 text-sm text-white/45">
        Updated {loadedAt ? time(loadedAt) : ""}. This page shows contact details: sign out on a shared computer. Every action here is recorded with your address.
      </p>
    </div>
  );
}
