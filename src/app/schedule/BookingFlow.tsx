"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Phone } from "lucide-react";
import { readyHref } from "@/lib/checklist";
import { callIcs, icsFileName } from "@/lib/scheduler/ics";
import { LANGUAGES } from "@/lib/site";

/**
 * The booking flow for the free 20-minute attorney call.
 *
 * Open times are shown before any contact detail is asked for. The form has no
 * free-text field and no upload: a broad topic, a preferred language and the
 * contact details needed to place the call. The server is the authority for
 * every time, hold and confirmation; this component only reflects its answers.
 */

type Step = "topic" | "time" | "details" | "verify" | "review" | "done" | "cancel" | "cancelled" | "callback" | "queued";

interface Day {
  key: string;
  slots: number[];
}
interface Availability {
  mode: "database" | "demo" | "closed";
  canBook: boolean;
  /** Whether a callback request will be taken. */
  callbacks?: boolean;
  timeZone: string;
  durationMin: number;
  /** False until text messages are built; the page then offers email only. */
  textReminders?: boolean;
  days: Day[];
}
interface Booking {
  ref: string;
  version: number;
  start: number;
  manageToken: string;
}

const OFFICE_TZ = "America/New_York";
const STORAGE = "ms-booking";

const TOPICS = [
  { id: "wills-trusts", label: "Wills & trusts", hint: "Planning or revisiting a plan" },
  { id: "real-estate", label: "Real estate", hint: "Buying, selling or a contract" },
  { id: "deed-review", label: "Deed review", hint: "Ownership or transfer questions" },
  { id: "help-me-choose", label: "Help me choose", hint: "Speak with the intake team" },
] as const;


const timeIn = (ms: number, zone: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(ms);
const dayIn = (ms: number, zone: string, long = false) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: long ? "long" : "short",
    month: long ? "long" : "short",
    day: "numeric",
  }).format(ms);

/**
 * The link in a booking's email ends in "#manage=<reference>.<token>". The
 * fragment is never sent to a server, so the token stays out of logs.
 */
function manageFromHash(hash: string): { ref: string; token: string } | null {
  if (!hash.startsWith("#manage=")) return null;
  const value = hash.slice("#manage=".length);
  const dot = value.indexOf(".");
  if (dot < 1 || dot === value.length - 1) return null;
  return { ref: value.slice(0, dot), token: value.slice(dot + 1) };
}

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

async function call(action: string, body?: unknown) {
  try {
    const response = await fetch(
      `/api/schedule/${action}/`, // trailing slash: the site redirects without it
      body === undefined
        ? { cache: "no-store" }
        : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    );
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: {} as Record<string, unknown> };
  }
}

const tile = "rounded-2xl border px-6 py-5 text-left transition-colors";
const tileOff = "border-navy-900/15 bg-white text-navy-900 hover:border-navy-900/50";
const tileOn = "border-navy-900 bg-navy-900 text-white";
const linkButton = "font-semibold text-navy-900 underline decoration-navy-900/40 underline-offset-4 transition-colors hover:decoration-gold-500";

export default function BookingFlow() {
  const [step, setStep] = useState<Step>("topic");
  const [avail, setAvail] = useState<Availability | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [topic, setTopic] = useState<string>("wills-trusts");
  // True once the visitor has booked in this visit. A booking opened from an emailed link does not say its topic.
  const [topicKnown, setTopicKnown] = useState(false);
  const [language, setLanguage] = useState<string>("en");
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [display, setDisplay] = useState<"office" | "local">("office");
  const [localZone, setLocalZone] = useState(OFFICE_TZ);
  const [hold, setHold] = useState<{ holdId: string; expiresAt: number; start: number } | null>(null);
  const [clock, setClock] = useState(0);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", email: "" });
  const [sms, setSms] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [code, setCode] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [editing, setEditing] = useState(false);
  const [callbackRef, setCallbackRef] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [month, setMonth] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opKey = useRef("");

  const zone = display === "office" ? OFFICE_TZ : localZone;
  const zoneLabel = display === "office" ? "Eastern" : "your";

  const loadAvailability = useCallback(async () => {
    const result = await call("availability");
    if (!result.ok) {
      setLoadFailed(true);
      return;
    }
    const data = result.data as unknown as Availability;
    setLoadFailed(false);
    setAvail(data);
    setDayKey((current) => (current && data.days.some((d) => d.key === current) ? current : (data.days[0]?.key ?? null)));
  }, []);

  useEffect(() => {
    setLocalZone(Intl.DateTimeFormat().resolvedOptions().timeZone || OFFICE_TZ);
    // A link such as /schedule/?lang=es&topic=real-estate arrives with those choices made.
    const asked = new URLSearchParams(window.location.search);
    const askedLang = asked.get("lang");
    const askedTopic = asked.get("topic");
    if (LANGUAGES.some((l) => l.id === askedLang)) setLanguage(askedLang as string);
    if (TOPICS.some((t) => t.id === askedTopic)) setTopic(askedTopic as string);
    // Opens the booking named by an emailed link. True when the address held one.
    const openLink = (): boolean => {
      const link = manageFromHash(window.location.hash);
      if (!link) return false;
      // Take the token out of the address bar and this history entry before anything else.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      void call("manage", { ref: link.ref, manageToken: link.token }).then((result) => {
        if (result.ok && result.data.status === "confirmed") {
          const next: Booking = {
            ref: String(result.data.ref),
            version: Number(result.data.version),
            start: Number(result.data.start),
            manageToken: link.token,
          };
          try {
            sessionStorage.setItem(STORAGE, JSON.stringify(next));
          } catch {
            /* ignore */
          }
          setBooking(next);
          setHold(null);
          setStart(null);
          setEditing(false);
          setNotice("");
          setStep("done");
        } else if (result.ok) {
          setNotice("");
          setStep("cancelled");
        } else {
          setNotice("This link has expired or is no longer valid. To change a call, please phone the office.");
        }
      });
      return true;
    };
    if (!openLink()) {
      try {
        const saved = sessionStorage.getItem(STORAGE);
        if (saved) {
          setBooking(JSON.parse(saved) as Booking);
          setStep("done");
        }
      } catch {
        /* a private window may refuse storage; the flow still works */
      }
    }
    void loadAvailability();
    // A link pasted into a tab that already shows this page changes only the fragment.
    const onHash = () => void openLink();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadAvailability]);

  // Move keyboard and screen-reader focus to each new step's heading.
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  // The countdown is a courtesy. The server decides whether a hold is still alive.
  useEffect(() => {
    if (!hold) return;
    setClock(Date.now());
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hold]);

  useEffect(() => {
    if (!hold || clock === 0 || clock < hold.expiresAt) return;
    setHold(null);
    setStart(null);
    setNotice(
      editing
        ? "The hold expired, so nothing changed. Your original call is still booked."
        : "The hold expired. Pick an open time to continue.",
    );
    setStep("time");
    void loadAvailability();
  }, [clock, hold, editing, loadAvailability]);

  const go = (next: Step) => {
    setNotice("");
    setStep(next);
  };

  const remaining = hold ? Math.max(0, Math.ceil((hold.expiresAt - (clock || Date.now())) / 1000)) : 0;
  const countdown = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const day = avail?.days.find((d) => d.key === dayKey) ?? null;
  const shownStart = booking && step === "done" ? booking.start : (hold?.start ?? start);
  // A text reminder is asked for only where the server says one can be sent.
  const wantsText = sms && avail?.textReminders === true;

  /** Hand the visitor a calendar file for the booked call. It is made in the browser; nothing is requested from the server. */
  function addToCalendar() {
    if (!booking) return;
    const file = callIcs({ ref: booking.ref, version: booking.version, start: booking.start, durationMin: avail?.durationMin ?? 20, now: Date.now() });
    const url = URL.createObjectURL(new Blob([file], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = icsFileName(booking.ref);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function placeHold() {
    if (start === null) return;
    setBusy(true);
    // A new booking says its topic, so the firm can count how many visitors started. A move says nothing new.
    const result = await call("holds", editing ? { start } : { start, topic });
    setBusy(false);
    if (result.ok) {
      setHold({ holdId: String(result.data.holdId), expiresAt: Number(result.data.expiresAt), start });
      opKey.current = newKey();
      go(editing ? "review" : "details");
    } else if (result.status === 409) {
      setStart(null);
      setNotice(
        result.data.reason === "paused"
          ? "Online times are paused right now. Please call the office or request a callback."
          : "That time was just taken. Please choose another.",
      );
      await loadAvailability();
    } else {
      setNotice(result.status === 429 && result.data.message ? String(result.data.message) : "We could not hold that time. Please call the office.");
    }
  }

  async function sendCode() {
    if (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim() || !form.email.trim()) {
      setNotice("Please fill in your name, phone number and email.");
      return;
    }
    if (!understood) {
      setNotice("Please confirm that you understand a consultation does not establish representation.");
      return;
    }
    setBusy(true);
    const result = await call("verify", { email: form.email, language });
    setBusy(false);
    if (result.ok) {
      setChallenge(String(result.data.challenge));
      setDemoCode(typeof result.data.demoCode === "string" ? result.data.demoCode : "");
      setCode("");
      go("verify");
    } else if (result.data.field === "email") {
      setNotice("That email address does not look right.");
    } else {
      setNotice(String(result.data.message ?? "We could not send your code. Please call the office."));
    }
  }

  async function confirm() {
    if (!hold) return;
    setBusy(true);
    const moving = editing && booking;
    const result = moving
      ? await call("change", {
          ref: booking.ref,
          version: booking.version,
          holdId: hold.holdId,
          manageToken: booking.manageToken,
          idempotencyKey: opKey.current,
        })
      : await call("appointments", {
          ...form,
          language,
          topic,
          smsConsent: wantsText,
          understood,
          holdId: hold.holdId,
          code,
          challenge,
          idempotencyKey: opKey.current,
        });
    setBusy(false);
    if (result.ok) {
      const next: Booking = {
        ref: String(result.data.ref),
        version: Number(result.data.version),
        start: Number(result.data.start),
        manageToken: moving ? booking.manageToken : String(result.data.manageToken),
      };
      try {
        sessionStorage.setItem(STORAGE, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      setBooking(next);
      if (!moving) setTopicKnown(true);
      setHold(null);
      setStart(null);
      setEditing(false);
      setStep("done");
      setNotice(moving ? "Your call has been moved. Your reference stayed the same." : "");
      void loadAvailability();
    } else if (result.data.error === "bad-code") {
      setNotice("That code did not match or has expired. Check the email, or go back and send a new code.");
      setStep("verify");
    } else if (result.data.status === "expired") {
      setHold(null);
      setStart(null);
      setNotice(
        moving ? "The hold expired, so nothing changed. Your original call is still booked." : "The hold expired. Pick an open time to continue.",
      );
      setStep("time");
      void loadAvailability();
    } else if (result.data.status === "stale") {
      setNotice("This booking was changed somewhere else. Nothing was changed here. Please call the office.");
    } else if (result.data.field) {
      setNotice(`Please check your ${String(result.data.field)}.`);
      setStep("details");
    } else {
      setNotice("We could not confirm that. Please call the office.");
    }
  }

  async function cancelBooking() {
    if (!booking) return;
    setBusy(true);
    const result = await call("cancel", {
      ref: booking.ref,
      version: booking.version,
      manageToken: booking.manageToken,
      idempotencyKey: opKey.current,
    });
    setBusy(false);
    if (result.ok) {
      try {
        sessionStorage.removeItem(STORAGE);
      } catch {
        /* ignore */
      }
      setBooking(null);
      go("cancelled");
      void loadAvailability();
    } else {
      setNotice("We could not cancel online. Your call is still booked. Please call the office.");
    }
  }

  async function requestCallback() {
    if (!form.firstName.trim() || !form.phone.trim()) {
      setNotice("Please give a first name and a phone number.");
      return;
    }
    setBusy(true);
    const result = await call("callbacks", {
      firstName: form.firstName,
      phone: form.phone,
      language,
      topic,
      idempotencyKey: opKey.current,
    });
    setBusy(false);
    if (result.ok) {
      setCallbackRef(String(result.data.ref));
      go("queued");
    } else if (result.data.field) {
      setNotice("Please check the phone number.");
    } else {
      setNotice("We could not record your request, so no one has been asked to call you. Please call the office: 954.454.4522 or 305.682.2324.");
    }
  }

  const setField = (name: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [name]: event.target.value }));

  const openCallback = () => {
    opKey.current = newKey();
    go("callback");
  };

  const whenLine = (ms: number) => `${dayIn(ms, zone, true)} · ${timeIn(ms, zone)} ${zoneLabel === "Eastern" ? "Eastern" : "your time"}`;
  const officeLine = (ms: number) => `Florida office time · ${timeIn(ms, OFFICE_TZ)} Eastern · ${avail?.durationMin ?? 20} minutes`;

  const headline: Record<Step, [string, string]> = {
    topic: ["How can we", "help?"],
    time: [editing ? "Choose a" : "Choose a", editing ? "new time." : "time to talk."],
    details: ["Where should we", "reach you?"],
    verify: ["Check your", "email."],
    review: ["One last", "look."],
    done: ["Your call is", "on the calendar."],
    cancel: ["Release this", "time?"],
    cancelled: ["Your time is", "released."],
    callback: ["Prefer a", "callback?"],
    queued: ["Request", "received."],
  };

  const closed = avail !== null && !avail.canBook;

  // ── The month calendar ────────────────────────────────────────────────
  // Day keys are office dates ("2027-01-12"), so plain UTC date arithmetic
  // lays them out the same way in every visitor's time zone.
  const months = Array.from(new Set((avail?.days ?? []).map((d) => d.key.slice(0, 7))));
  const viewMonth = month && months.includes(month) ? month : (dayKey?.slice(0, 7) ?? months[0] ?? null);
  const openCount = new Map((avail?.days ?? []).map((d) => [d.key, d.slots.length]));
  const monthAt = (ym: string) => {
    const [y, m] = ym.split("-").map(Number);
    return { y, m };
  };
  const monthName = (ym: string) => {
    const { y, m } = monthAt(ym);
    return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, 1));
  };
  const weeksOf = (ym: string): (number | null)[][] => {
    const { y, m } = monthAt(ym);
    const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  };
  const dayLabel = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(Date.UTC(y, m - 1, d));
  };
  const monthIndex = viewMonth ? months.indexOf(viewMonth) : -1;

  const topicLabel = TOPICS.find((t) => t.id === topic)?.label ?? "";
  const languageLabel = LANGUAGES.find((l) => l.id === language)?.label ?? "";
  const stage: Record<Step, string> = {
    topic: "Step 1 of 4",
    time: editing ? "Move your call" : "Step 2 of 4",
    details: "Step 3 of 4",
    verify: "Step 3 of 4",
    review: editing ? "Move your call" : "Step 4 of 4",
    done: "Manage your call",
    cancel: "Manage your call",
    cancelled: "Cancelled",
    callback: "Callback",
    queued: "Callback",
  };
  const phoneOnly = (loadFailed || closed) && step !== "callback" && step !== "queued" && step !== "done" && step !== "cancel" && step !== "cancelled";
  const showTime = shownStart !== null && step !== "topic" && step !== "callback" && step !== "queued" && step !== "cancelled";
  const receipt = (step === "done" || step === "cancel") && booking;

  return (
    <div className="container-site pb-16 pt-10 sm:pt-14 lg:pb-24">
      <p className="eyebrow">
        Consultation
        <span aria-hidden className="sep">/</span>
        {phoneOnly ? "By phone for now" : stage[step]}
      </p>
      <h1 ref={heading} tabIndex={-1} className="display mt-4 outline-none">
        {phoneOnly ? (
          <>
            Book your call <em>by phone.</em>
          </>
        ) : (
          <>
            {headline[step][0]} <em>{headline[step][1]}</em>
          </>
        )}
      </h1>

      {avail?.mode === "demo" && (
        <p className="notice-amber mt-6 text-[0.95rem]">
          <strong className="font-semibold">Demonstration mode.</strong> This is a sample calendar. Nothing is saved, no email or text is sent, and no call is booked with the firm.
        </p>
      )}

      <div className="mt-8 grid grid-cols-1 overflow-hidden rounded-4xl border border-navy-900/10 bg-white shadow-card lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <aside className="panel-navy min-w-0 !rounded-none !border-0 !shadow-none p-7 sm:p-9" aria-label="About this call">
          <p className="eyebrow">{receipt ? "Confirmation" : "Initial conversation"}</p>
          <span aria-hidden className={`rule-gold mt-5 ${receipt ? "!w-full" : ""}`} />
          {receipt ? (
            <>
              <p className="mt-7 font-serif text-[3rem] leading-none">{booking.ref.replace("-", " · ")}</p>
              <p className="mt-5 font-semibold">{whenLine(booking.start)}</p>
              <p className="mt-2 text-white/75">Your reference stays the same when you move the call.</p>
            </>
          ) : (
            <>
              <h2 className="mt-7 font-serif text-[2.7rem] leading-none">Free consultation</h2>
              {showTime && shownStart !== null ? (
                <>
                  <p className="mt-5 font-semibold">{whenLine(shownStart)}</p>
                  <p className="mt-2 text-white/75">
                    {topicLabel}
                    {language !== "en" && <> · <span lang={language}>{languageLabel}</span> requested</>}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-5 font-semibold">20 minutes by phone</p>
                  <p className="mt-2 text-white/75">An attorney will call you. We confirm language availability separately.</p>
                </>
              )}
            </>
          )}

          <div className="mt-8 h-px bg-white/15" />
          <p className="mt-7 text-white/75">Prefer a person?</p>
          <p className="mt-1.5 flex items-center gap-2.5 font-serif text-[2.1rem] leading-none">
            <Phone size={20} aria-hidden className="text-gold-300" />
            <a href="tel:+19544544522" className="text-white no-underline hover:text-gold-300">954.454.4522</a>
          </p>
          <p className="mt-3 text-white/75">
            Broward <span aria-hidden className="mx-1.5">·</span>
            <a href="tel:+13056822324" className="text-white no-underline hover:text-gold-300">305.682.2324</a> Miami-Dade
          </p>
          <div className="mt-8 h-px bg-white/15" />
          <p className="mt-7 leading-relaxed text-white/75">
            100 North Federal Highway
            <br />
            Suite 200 · Hallandale Beach, FL
          </p>
          <p className="mt-6 text-sm leading-relaxed text-white/60">If a deadline is close, call the office. An online request cannot protect a deadline.</p>
        </aside>

        <section className="min-w-0 p-7 sm:p-9 lg:p-11" aria-label="Schedule a consultation">
          <div aria-live="polite" className="min-h-[1px]">
            {notice && <p role="status" className="notice-amber mb-6 text-[0.97rem]">{notice}</p>}
          </div>

          {avail === null && !loadFailed && <p className="text-ink-500">Loading open times…</p>}

          {phoneOnly && (
            <div>
              <h2 className="font-serif text-[2.3rem] leading-tight text-navy-900">Call and we will find a time together.</h2>
              <p className="mt-3 max-w-xl leading-relaxed text-ink-500">
                Online booking is not open right now. A person answers Monday to Friday, 9 am to 5 pm Eastern, and can place your free 20-minute call with an attorney.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a href="tel:+19544544522" className="btn-gold">
                  <Phone size={17} aria-hidden />
                  954.454.4522
                  <span className="font-normal opacity-80">Broward</span>
                </a>
                <a href="tel:+13056822324" className="btn-ghost">
                  <Phone size={17} aria-hidden />
                  305.682.2324
                  <span className="font-normal text-ink-500">Miami-Dade</span>
                </a>
              </div>
              <ul className="mt-8">
                {[
                  ["It is free.", "The first call costs nothing and creates no obligation."],
                  ["An attorney calls you.", "Twenty minutes, at the time you agree with the office."],
                  ["Bring questions, not documents.", "A broad topic is enough for the first call."],
                ].map(([title, sub]) => (
                  <li key={title} className="row !py-4">
                    <span className="tile"><Check size={22} strokeWidth={1.8} aria-hidden /></span>
                    <span className="min-w-0 flex-1">
                      <span className="row-title">{title}</span>
                      <span className="row-sub">{sub}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {avail?.callbacks === true && !loadFailed && (
                <button type="button" className={`${linkButton} mt-6`} onClick={openCallback}>Request a callback instead</button>
              )}
            </div>
          )}

          {avail?.canBook && step === "topic" && (
            <div>
              <h2 className="font-serif text-[2.3rem] leading-tight text-navy-900">What brings you here?</h2>
              <p className="mt-3 text-ink-500">A broad topic is enough. Please leave out names of other people and case details.</p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2" role="group" aria-label="What brings you here?">
                {TOPICS.map((t) => (
                  <button key={t.id} type="button" aria-pressed={topic === t.id} onClick={() => setTopic(t.id)} className={`${tile} ${topic === t.id ? tileOn : tileOff}`}>
                    <span className="block text-[1.05rem] font-semibold">{t.label}</span>
                    <span className={`mt-1 block ${topic === t.id ? "text-white/80" : "text-ink-500"}`}>{t.hint}</span>
                  </button>
                ))}
              </div>
              <label className="mt-7 block font-semibold text-navy-900">
                Preferred conversation language
                <select className="field mt-2.5 font-normal" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </select>
                <span className="mt-2.5 block font-normal text-ink-500">We check who is available before promising a language match.</span>
              </label>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={openCallback}>Request a callback</button>
                <button type="button" className="btn-gold" onClick={() => go("time")}>See available times →</button>
              </div>
            </div>
          )}

          {avail?.canBook && step === "time" && (
            <div>
              {editing && <p className="notice-teal mb-6 text-[0.97rem]">Your original call stays booked until the new time is confirmed.</p>}
              {avail.days.length === 0 || !viewMonth ? (
                <p className="text-ink-700">There are no open times online right now. Please call the office or request a callback.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <h2 className="font-serif text-[2.3rem] leading-none text-navy-900">{monthName(viewMonth)}</h2>
                      {months.length > 1 && (
                        <span className="flex gap-1">
                          <button type="button" aria-label="Earlier month" disabled={monthIndex <= 0} onClick={() => setMonth(months[monthIndex - 1])} className="grid h-9 w-9 place-items-center rounded-full border border-navy-900/15 text-navy-900 transition-colors hover:border-navy-900/50 disabled:opacity-30">‹</button>
                          <button type="button" aria-label="Later month" disabled={monthIndex >= months.length - 1} onClick={() => setMonth(months[monthIndex + 1])} className="grid h-9 w-9 place-items-center rounded-full border border-navy-900/15 text-navy-900 transition-colors hover:border-navy-900/50 disabled:opacity-30">›</button>
                        </span>
                      )}
                    </div>
                    <label>
                      <span className="sr-only">Show times in</span>
                      <select className="field !w-auto !py-2.5 font-semibold" value={display} onChange={(e) => setDisplay(e.target.value as "office" | "local")}>
                        <option value="office">Eastern time</option>
                        {localZone !== OFFICE_TZ && <option value="local">My time zone</option>}
                      </select>
                    </label>
                  </div>

                  <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                    <table className="w-full table-fixed border-separate border-spacing-1 text-center">
                      <caption className="sr-only">Open days in {monthName(viewMonth)}. Choose a day to see its times.</caption>
                      <thead>
                        <tr className="text-sm text-ink-400">
                          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                            <th key={d} scope="col" className="pb-2 font-medium">{d}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {weeksOf(viewMonth).map((week, w) => (
                          <tr key={w}>
                            {week.map((n, i) => {
                              if (n === null) return <td key={i} />;
                              const key = `${viewMonth}-${String(n).padStart(2, "0")}`;
                              const open = openCount.get(key) ?? 0;
                              if (!open) return <td key={i} className="h-12 text-[1.05rem] text-ink-400/80 sm:h-14">{n}</td>;
                              const on = dayKey === key;
                              return (
                                <td key={i}>
                                  <button
                                    type="button"
                                    aria-pressed={on}
                                    aria-label={`${dayLabel(key)}, ${open} open ${open === 1 ? "time" : "times"}`}
                                    onClick={() => { setDayKey(key); setStart(null); }}
                                    className={`h-12 w-full rounded-xl text-[1.05rem] font-bold transition-colors sm:h-14 ${on ? "bg-navy-900 text-white" : "bg-navy-900/[0.06] text-navy-900 hover:bg-gold-100"}`}
                                  >
                                    {n}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {day && (
                      <div>
                        <p className="font-serif text-[1.9rem] leading-none text-navy-900">{dayIn(day.slots[0], OFFICE_TZ)}</p>
                        <div className="mt-4 grid grid-cols-2 gap-2.5" role="group" aria-label="Time">
                          {day.slots.map((s) => (
                            <button key={s} type="button" aria-pressed={start === s} onClick={() => setStart(s)} className={`rounded-2xl border px-3 py-3.5 text-center text-[1.02rem] font-semibold transition-colors ${start === s ? "border-navy-900 bg-navy-900 text-white shadow-[0_0_0_2px_#d1aa40]" : "border-navy-900/15 bg-white text-navy-900 hover:border-navy-900/50"}`}>
                              {timeIn(s, zone)}
                            </button>
                          ))}
                        </div>
                        <p className="mt-4 text-ink-500">Times shown in {zoneLabel === "Eastern" ? "Eastern time" : `your time zone (${localZone})`}.</p>
                        <button type="button" className={`${linkButton} mt-4`} onClick={openCallback}>Request a callback</button>
                      </div>
                    )}
                  </div>
                </>
              )}
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-7">
                <button type="button" className={linkButton} onClick={() => (editing ? (setEditing(false), go("done")) : go("topic"))}>← Back</button>
                <button type="button" className="btn-gold" disabled={start === null || busy} onClick={placeHold}>Hold for 5 minutes →</button>
              </div>
            </div>
          )}

          {avail?.canBook && step === "details" && hold && (
            <form onSubmit={(e) => { e.preventDefault(); void sendCode(); }} noValidate>
              <p className="badge-teal">Held for {countdown}</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-navy-900">First name<input className="field mt-2 font-normal" autoComplete="given-name" value={form.firstName} onChange={setField("firstName")} /></label>
                <label className="block text-sm font-semibold text-navy-900">Last name<input className="field mt-2 font-normal" autoComplete="family-name" value={form.lastName} onChange={setField("lastName")} /></label>
                <label className="block text-sm font-semibold text-navy-900">Phone<input className="field mt-2 font-normal" type="tel" autoComplete="tel" value={form.phone} onChange={setField("phone")} /></label>
                <label className="block text-sm font-semibold text-navy-900">Email<input className="field mt-2 font-normal" type="email" autoComplete="email" value={form.email} onChange={setField("email")} /></label>
              </div>
              <p className="mt-5 text-ink-500">That is all we need to place the call. Please do not send documents or the facts of a matter here.</p>
              {avail.textReminders === true && (
                <label className="mt-5 flex items-start gap-3 text-ink-700">
                  <input type="checkbox" className="mt-1 h-5 w-5 accent-navy-900" checked={sms} onChange={(e) => setSms(e.target.checked)} />
                  <span>Also send an appointment reminder by text. Optional. Message and data rates may apply. Reply STOP to opt out.</span>
                </label>
              )}
              <label className="mt-5 flex items-start gap-3 text-ink-700">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-navy-900" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
                <span>I understand that scheduling a consultation does not create an attorney-client relationship.</span>
              </label>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-7">
                <button type="button" className={linkButton} onClick={() => go("time")}>← Back</button>
                <button type="submit" className="btn-gold" disabled={busy}>Send my code →</button>
              </div>
            </form>
          )}

          {avail?.canBook && step === "verify" && hold && (
            <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) { opKey.current = newKey(); go("review"); } }}>
              <p className="badge-teal">Held for {countdown}</p>
              <p className="mt-6 text-[1.05rem] text-ink-700">We sent a six-character code to <strong>{form.email}</strong>. Enter it to show the address is yours.</p>
              {demoCode && (
                <p className="notice-amber mt-5 text-[0.97rem]">
                  Demonstration: no email was sent. Your code is <strong className="font-mono tracking-widest">{demoCode}</strong>.
                </p>
              )}
              <label className="mt-6 block text-sm font-semibold text-navy-900">
                Verification code
                <input className="field mt-2 max-w-[15rem] font-mono text-xl uppercase tracking-[0.3em]" aria-label="Verification code" inputMode="text" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              </label>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-7">
                <button type="button" className={linkButton} onClick={() => go("details")}>← Change my details</button>
                <button type="submit" className="btn-gold" disabled={code.trim().length < 6}>Review my time →</button>
              </div>
            </form>
          )}

          {avail?.canBook && step === "review" && hold && (
            <div>
              <p className="badge-teal">Held for {countdown}</p>
              <p className="mt-6 font-serif text-[2.3rem] leading-tight text-navy-900">{whenLine(hold.start)}</p>
              <p className="notice-teal mt-5 text-[0.97rem]">{officeLine(hold.start)}</p>
              {editing && booking ? (
                <p className="mt-5 text-ink-700">Reference {booking.ref.replace("-", " · ")}. Your first time is released only after this one is confirmed.</p>
              ) : (
                <dl className="mt-5">
                  <div className="row !py-3.5"><dt className="w-28 shrink-0 text-ink-500">Name</dt><dd className="font-semibold text-navy-900">{form.firstName} {form.lastName}</dd></div>
                  <div className="row !py-3.5"><dt className="w-28 shrink-0 text-ink-500">Reach you at</dt><dd className="min-w-0 break-words text-navy-900">{form.phone} · {form.email}</dd></div>
                  <div className="row !py-3.5"><dt className="w-28 shrink-0 text-ink-500">About</dt><dd className="text-navy-900">{topicLabel} · {languageLabel} requested</dd></div>
                  <div className="row !py-3.5"><dt className="w-28 shrink-0 text-ink-500">Fee</dt><dd className="text-navy-900">Free. Confirmation and reminders by email{wantsText ? ", plus a text reminder" : ""}.</dd></div>
                </dl>
              )}
              <p className="mt-5 text-sm text-ink-500">No professional relationship is created by reserving a call.</p>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-7">
                <button type="button" className={linkButton} onClick={() => go(editing ? "time" : "verify")}>← Back</button>
                <button type="button" className="btn-gold" disabled={busy} onClick={confirm}>{editing ? "Confirm new time →" : "Confirm my call →"}</button>
              </div>
            </div>
          )}

          {step === "done" && booking && (
            <div>
              <span className="grid h-16 w-16 place-items-center rounded-full bg-teal-100 text-teal-700"><Check size={30} strokeWidth={1.6} aria-hidden /></span>
              <p className="mt-6 font-serif text-[2.5rem] leading-tight text-navy-900">{whenLine(booking.start)}</p>
              <p className="mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-ink-700">Expect a call at the number you gave us. Keep your main questions nearby, and please keep any records until the firm asks for them.</p>
              <p className="notice-teal mt-5 text-[0.97rem]">{officeLine(booking.start)}</p>
              <div className="mt-6">
                <p className="font-semibold text-navy-900">For the first 20 minutes</p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-ink-700">
                  <li>What decision would you like help with?</li>
                  <li>Do you already have a will, a trust or a contract in hand?</li>
                  <li>Is there a date the lawyer should know about?</li>
                </ol>
              </div>
              {booking.start <= Date.now() ? (
                <p className="mt-6 text-ink-500">This call&apos;s time has passed. To arrange another, please call the office.</p>
              ) : (
                <>
                  <p className="mt-6 text-ink-500">
                    {avail?.mode === "demo"
                      ? "Keep this page open to change the call, or phone the office."
                      : "A confirmation email is on its way, with a link to change or cancel later. You can also phone the office."}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button type="button" className="btn-navy" onClick={() => { setEditing(true); setStart(null); go("time"); }}>Reschedule</button>
                    <button type="button" className="btn-ghost !border-danger-600/40 !text-danger-600" onClick={() => { opKey.current = newKey(); go("cancel"); }}>Cancel appointment</button>
                    <button type="button" className={`${linkButton} ml-2`} onClick={addToCalendar}>Add to calendar</button>
                    <a href="/tools/meeting-planner/" className={`${linkButton} ml-2`}>Prepare questions</a>
                    <a href={readyHref(topicKnown ? topic : null)} className={`${linkButton} ml-2`}>What to have ready</a>
                  </div>
                </>
              )}
            </div>
          )}

          {step === "cancel" && booking && (
            <div>
              <p className="font-serif text-[2.3rem] leading-tight text-navy-900">{whenLine(booking.start)}</p>
              <p className="mt-4 text-[1.05rem] text-ink-700">Cancelling releases your time and stops any reminders that have not gone out.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" className="btn-navy" onClick={() => go("done")}>Keep appointment</button>
                <button type="button" className="btn-ghost !border-danger-600/40 !text-danger-600" disabled={busy} onClick={cancelBooking}>Yes, cancel</button>
              </div>
            </div>
          )}

          {step === "cancelled" && (
            <div>
              <p className="text-[1.05rem] text-ink-700">Your appointment is cancelled and no reminders remain.</p>
              {avail?.canBook && <button type="button" className="btn-gold mt-6" onClick={() => go("time")}>Choose another time</button>}
            </div>
          )}

          {step === "callback" && (
            <form onSubmit={(e) => { e.preventDefault(); void requestCallback(); }} noValidate>
              <p className="text-[1.05rem] leading-relaxed text-ink-700">Leave a name and number and the intake team will call you. Please leave out private details. This request cannot protect a deadline; if one is close, call the office now.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-navy-900">First name<input className="field mt-2 font-normal" autoComplete="given-name" value={form.firstName} onChange={setField("firstName")} /></label>
                <label className="block text-sm font-semibold text-navy-900">Phone<input className="field mt-2 font-normal" type="tel" autoComplete="tel" value={form.phone} onChange={setField("phone")} /></label>
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-navy-900/10 pt-7">
                <button type="button" className={linkButton} onClick={() => go(booking ? "done" : avail?.canBook ? "time" : "topic")}>← Back</button>
                <button type="submit" className="btn-gold" disabled={busy}>Request a callback</button>
              </div>
            </form>
          )}

          {step === "queued" && (
            <div>
              <p className="eyebrow">Callback request · {callbackRef.replace("-", "–")}</p>
              <p className="notice-teal mt-5">Your request is with the intake team. No appointment has been made.</p>
              {avail?.canBook && <button type="button" className="btn-ghost mt-6" onClick={() => go(booking ? "done" : "time")}>{booking ? "Return to my booking" : "See available times"}</button>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
