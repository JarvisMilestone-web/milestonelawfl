"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Phone } from "lucide-react";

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

const LANGUAGES = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
  { id: "ru", label: "Русский" },
  { id: "uk", label: "Українська" },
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

const input = "w-full rounded-xl border border-navy-800/20 bg-white px-4 py-3 text-ink-900 placeholder:text-ink-400";
const tile = "rounded-xl border px-4 py-3 text-left transition-colors";
const tileOff = "border-navy-800/15 bg-white hover:border-gold-500";
const tileOn = "border-navy-800 bg-navy-800 text-white";
const linkButton = "font-medium text-navy-800 underline underline-offset-4 hover:text-gold-600";

export default function BookingFlow() {
  const [step, setStep] = useState<Step>("topic");
  const [avail, setAvail] = useState<Availability | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [topic, setTopic] = useState<string>("wills-trusts");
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

  async function placeHold() {
    if (start === null) return;
    setBusy(true);
    const result = await call("holds", { start });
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
      setNotice("We could not hold that time. Please call the office.");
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

  return (
    <div className="container-site py-10 md:py-14">
      {avail?.mode === "demo" && (
        <p className="mb-6 rounded-xl border border-gold-500/40 bg-gold-200/30 px-4 py-3 text-sm text-ink-700">
          <strong>Demonstration mode.</strong> This is a sample calendar. Nothing is saved, no email or text is sent, and no call is booked with the firm.
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <aside className="card-navy min-w-0 p-6 md:p-7" aria-label="About this call">
          <p className="eyebrow !text-gold-300">Initial conversation</p>
          <h2 className="mt-3 text-3xl text-white">Free consultation</h2>
          <p className="mt-2 font-semibold text-white">20 minutes by phone</p>
          <p className="mt-1 text-sm text-white/70">An attorney will call you. We confirm language availability separately.</p>
          {shownStart !== null && step !== "topic" && step !== "callback" && step !== "queued" && step !== "cancelled" && (
            <p className="mt-5 rounded-xl bg-white/10 px-4 py-3 text-sm text-white">
              <span className="block font-semibold">{whenLine(shownStart)}</span>
              <span className="block text-white/70">{officeLine(shownStart)}</span>
            </p>
          )}
          <div className="mt-6 h-px bg-white/15" />
          <p className="mt-5 text-xs uppercase tracking-[0.18em] text-white/60">Prefer a person?</p>
          <p className="mt-2 flex items-center gap-2 text-2xl font-serif text-white">
            <Phone size={18} aria-hidden className="text-gold-300" />
            <a href="tel:9544544522" className="hover:underline">954.454.4522</a>
          </p>
          <p className="mt-1 text-sm text-white/70">
            Broward · <a href="tel:3056822324" className="hover:underline">305.682.2324</a> Miami-Dade
          </p>
          <p className="mt-5 text-sm text-white/70">100 North Federal Highway, Suite 200 · Hallandale Beach, FL</p>
          <p className="mt-5 text-xs text-white/60">If a deadline is close, call the office. An online request cannot protect a deadline.</p>
        </aside>

        <section className="card min-w-0 p-6 md:p-8" aria-label="Schedule a consultation">
          <h2 ref={heading} tabIndex={-1} className="text-3xl text-navy-800 outline-none md:text-4xl">
            {headline[step][0]} <em className="text-gold-500">{headline[step][1]}</em>
          </h2>

          <div aria-live="polite" className="mt-4 min-h-[1px]">
            {notice && <p role="status" className="rounded-xl bg-[#fbeed9] px-4 py-3 text-sm text-[#5f4a12]">{notice}</p>}
          </div>

          {avail === null && !loadFailed && <p className="mt-6 text-ink-500">Loading open times…</p>}

          {(loadFailed || closed) && step !== "callback" && step !== "queued" && (
            <div className="mt-6 space-y-4">
              <p className="text-ink-700">
                Online booking is not open right now. Please call <a className={linkButton} href="tel:9544544522">954.454.4522</a> (Broward) or{" "}
                <a className={linkButton} href="tel:3056822324">305.682.2324</a> (Miami-Dade), Monday to Friday, 9 AM to 5 PM Eastern.
              </p>
              {avail?.mode !== "closed" && !loadFailed && (
                <button type="button" className="btn-outline-dark" onClick={openCallback}>Request a callback</button>
              )}
            </div>
          )}

          {avail?.canBook && step === "topic" && (
            <div className="mt-6 space-y-6">
              <p className="text-ink-500">A broad topic is enough. Please leave out names of other people and case details.</p>
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="What brings you here?">
                {TOPICS.map((t) => (
                  <button key={t.id} type="button" aria-pressed={topic === t.id} onClick={() => setTopic(t.id)} className={`${tile} ${topic === t.id ? tileOn : tileOff}`}>
                    <span className="block font-semibold">{t.label}</span>
                    <span className={`block text-sm ${topic === t.id ? "text-white/75" : "text-ink-500"}`}>{t.hint}</span>
                  </button>
                ))}
              </div>
              <label className="block text-sm font-semibold text-navy-800">
                Preferred conversation language
                <select className={`${input} mt-2 font-normal`} value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
                </select>
                <span className="mt-2 block font-normal text-ink-500">We check who is available before promising a language match.</span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={openCallback}>Request a callback instead</button>
                <button type="button" className="btn-gold" onClick={() => go("time")}>See available times →</button>
              </div>
            </div>
          )}

          {avail?.canBook && step === "time" && (
            <div className="mt-6 space-y-6">
              {editing && (
                <p className="rounded-xl bg-success-100 px-4 py-3 text-sm text-success-600">
                  Your original call stays booked until the new time is confirmed.
                </p>
              )}
              {avail.days.length === 0 ? (
                <p className="text-ink-700">There are no open times online right now. Please call the office or request a callback.</p>
              ) : (
                <>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <p className="text-sm font-semibold text-navy-800">Choose a day</p>
                    <label className="text-sm text-ink-500">
                      <span className="sr-only">Show times in</span>
                      <select className="rounded-lg border border-navy-800/20 bg-white px-3 py-2 text-sm" value={display} onChange={(e) => setDisplay(e.target.value as "office" | "local")}>
                        <option value="office">Eastern time (the office)</option>
                        {localZone !== OFFICE_TZ && <option value="local">My time zone ({localZone})</option>}
                      </select>
                    </label>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Day">
                    {avail.days.slice(0, 12).map((d) => (
                      <button key={d.key} type="button" aria-pressed={dayKey === d.key} onClick={() => { setDayKey(d.key); setStart(null); }} className={`${tile} shrink-0 ${dayKey === d.key ? tileOn : tileOff}`}>
                        <span className="block font-semibold">{dayIn(d.slots[0], OFFICE_TZ)}</span>
                        <span className={`block text-xs ${dayKey === d.key ? "text-white/75" : "text-ink-500"}`}>{d.slots.length} open</span>
                      </button>
                    ))}
                  </div>
                  {day && (
                    <div>
                      <p className="text-sm font-semibold text-navy-800">{dayIn(day.slots[0], OFFICE_TZ, true)}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Time">
                        {day.slots.map((s) => (
                          <button key={s} type="button" aria-pressed={start === s} onClick={() => setStart(s)} className={`${tile} text-center font-semibold ${start === s ? tileOn : tileOff}`}>
                            {timeIn(s, zone)}
                          </button>
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-ink-500">Times shown in {zoneLabel === "Eastern" ? "Eastern time" : `your time zone (${localZone})`}.</p>
                    </div>
                  )}
                </>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={() => (editing ? (setEditing(false), go("done")) : go("topic"))}>← Back</button>
                <div className="flex flex-wrap items-center gap-4">
                  <button type="button" className={linkButton} onClick={openCallback}>Request a callback</button>
                  <button type="button" className="btn-gold disabled:cursor-not-allowed disabled:opacity-50" disabled={start === null || busy} onClick={placeHold}>Hold for 5 minutes →</button>
                </div>
              </div>
            </div>
          )}

          {avail?.canBook && step === "details" && hold && (
            <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); void sendCode(); }} noValidate>
              <p className="font-semibold text-gold-600">Held for {countdown}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-navy-800">First name<input className={`${input} mt-2 font-normal`} autoComplete="given-name" value={form.firstName} onChange={setField("firstName")} /></label>
                <label className="block text-sm font-semibold text-navy-800">Last name<input className={`${input} mt-2 font-normal`} autoComplete="family-name" value={form.lastName} onChange={setField("lastName")} /></label>
                <label className="block text-sm font-semibold text-navy-800">Phone<input className={`${input} mt-2 font-normal`} type="tel" autoComplete="tel" value={form.phone} onChange={setField("phone")} /></label>
                <label className="block text-sm font-semibold text-navy-800">Email<input className={`${input} mt-2 font-normal`} type="email" autoComplete="email" value={form.email} onChange={setField("email")} /></label>
              </div>
              <p className="text-sm text-ink-500">That is all we need to place the call. Please do not send documents or the facts of a matter here.</p>
              {avail.textReminders === true && (
                <label className="flex items-start gap-3 text-sm text-ink-700">
                  <input type="checkbox" className="mt-1 h-4 w-4" checked={sms} onChange={(e) => setSms(e.target.checked)} />
                  <span>Also send an appointment reminder by text. Optional. Message and data rates may apply. Reply STOP to opt out.</span>
                </label>
              )}
              <label className="flex items-start gap-3 text-sm text-ink-700">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
                <span>I understand that scheduling a consultation does not create an attorney-client relationship.</span>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={() => go("time")}>← Back</button>
                <button type="submit" className="btn-gold disabled:opacity-50" disabled={busy}>Send my code →</button>
              </div>
            </form>
          )}

          {avail?.canBook && step === "verify" && hold && (
            <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); if (code.trim()) { opKey.current = newKey(); go("review"); } }}>
              <p className="font-semibold text-gold-600">Held for {countdown}</p>
              <p className="text-ink-700">We sent a six-character code to <strong>{form.email}</strong>. Enter it to show the address is yours.</p>
              {demoCode && (
                <p className="rounded-xl border border-gold-500/40 bg-gold-200/30 px-4 py-3 text-sm text-ink-700">
                  Demonstration: no email was sent. Your code is <strong className="font-mono tracking-widest">{demoCode}</strong>.
                </p>
              )}
              <label className="block text-sm font-semibold text-navy-800">
                Verification code
                <input className={`${input} mt-2 max-w-[14rem] font-mono text-lg uppercase tracking-[0.3em]`} aria-label="Verification code" inputMode="text" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={() => go("details")}>← Change my details</button>
                <button type="submit" className="btn-gold disabled:opacity-50" disabled={code.trim().length < 6}>Review my time →</button>
              </div>
            </form>
          )}

          {avail?.canBook && step === "review" && hold && (
            <div className="mt-6 space-y-5">
              <p className="font-semibold text-gold-600">Held for {countdown}</p>
              <div className="rounded-xl bg-success-100 px-4 py-3 text-success-600">
                <p className="font-semibold">{whenLine(hold.start)}</p>
                <p className="text-sm">{officeLine(hold.start)}</p>
              </div>
              {editing && booking ? (
                <p className="text-ink-700">Reference {booking.ref.replace("-", " · ")}. Your first time is released only after this one is confirmed.</p>
              ) : (
                <div className="text-ink-700">
                  <p className="text-xl font-serif text-navy-800">{form.firstName} {form.lastName}</p>
                  <p>{form.phone} · {form.email}</p>
                  <p>{TOPICS.find((t) => t.id === topic)?.label} · {LANGUAGES.find((l) => l.id === language)?.label} requested</p>
                  <p>Confirmation and reminders by email{wantsText ? ", plus a text reminder" : ""} · Free</p>
                </div>
              )}
              <p className="text-sm text-ink-500">No professional relationship is created by reserving a call.</p>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={() => go(editing ? "time" : "verify")}>← Back</button>
                <button type="button" className="btn-gold disabled:opacity-50" disabled={busy} onClick={confirm}>{editing ? "Confirm new time →" : "Confirm my call →"}</button>
              </div>
            </div>
          )}

          {step === "done" && booking && (
            <div className="mt-6 space-y-5">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-success-100 text-success-600"><Check size={22} aria-hidden /></span>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-gold-600">Reference {booking.ref.replace("-", " · ")}</p>
              </div>
              <p className="text-2xl font-serif text-navy-800">{whenLine(booking.start)}</p>
              <p className="rounded-xl bg-success-100 px-4 py-3 text-sm text-success-600">{officeLine(booking.start)}</p>
              <p className="text-ink-700">Expect a call at the number you gave us. Keep your main questions nearby, and please wait for a secure invitation before sharing any records.</p>
              <div>
                <p className="text-sm font-semibold text-navy-800">For the first 20 minutes</p>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-700">
                  <li>What decision would you like help with?</li>
                  <li>Do you already have a will, a trust or a contract in hand?</li>
                  <li>Is there a date the lawyer should know about?</li>
                </ol>
              </div>
              {booking.start <= Date.now() ? (
                <p className="text-sm text-ink-500">This call&apos;s time has passed. To arrange another, please call the office.</p>
              ) : (
                <>
                  <p className="text-sm text-ink-500">
                    Your reference stays the same if you move the call.{" "}
                    {avail?.mode === "demo"
                      ? "Keep this page open to change it, or call the office."
                      : "A confirmation email is on its way, with a link to change or cancel later. You can also call the office."}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button type="button" className="btn-navy" onClick={() => { setEditing(true); setStart(null); go("time"); }}>Reschedule</button>
                    <button type="button" className="btn-outline-dark" onClick={() => { opKey.current = newKey(); go("cancel"); }}>Cancel appointment</button>
                  </div>
                </>
              )}
            </div>
          )}

          {step === "cancel" && booking && (
            <div className="mt-6 space-y-5">
              <p className="text-2xl font-serif text-navy-800">{whenLine(booking.start)}</p>
              <p className="text-ink-700">Cancelling releases your time and stops any reminders that have not gone out.</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-navy" onClick={() => go("done")}>Keep appointment</button>
                <button type="button" className="btn-outline-dark disabled:opacity-50" disabled={busy} onClick={cancelBooking}>Yes, cancel</button>
              </div>
            </div>
          )}

          {step === "cancelled" && (
            <div className="mt-6 space-y-5">
              <p className="text-ink-700">Your appointment is cancelled and no reminders remain.</p>
              {avail?.canBook && <button type="button" className="btn-gold" onClick={() => go("time")}>Choose another time</button>}
            </div>
          )}

          {step === "callback" && (
            <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); void requestCallback(); }} noValidate>
              <p className="text-ink-700">Leave a name and number and the intake team will call you. Please leave out private details. This request cannot protect a deadline; if one is close, call the office now.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-navy-800">First name<input className={`${input} mt-2 font-normal`} autoComplete="given-name" value={form.firstName} onChange={setField("firstName")} /></label>
                <label className="block text-sm font-semibold text-navy-800">Phone<input className={`${input} mt-2 font-normal`} type="tel" autoComplete="tel" value={form.phone} onChange={setField("phone")} /></label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button type="button" className={linkButton} onClick={() => go(booking ? "done" : avail?.canBook ? "time" : "topic")}>← Back</button>
                <button type="submit" className="btn-gold disabled:opacity-50" disabled={busy}>Request a callback</button>
              </div>
            </form>
          )}

          {step === "queued" && (
            <div className="mt-6 space-y-5">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-gold-600">Callback request · {callbackRef.replace("-", "–")}</p>
              <p className="rounded-xl bg-success-100 px-4 py-3 text-success-600">Your request is with the intake team. No appointment has been made.</p>
              {avail?.canBook && <button type="button" className="btn-outline-dark" onClick={() => go(booking ? "done" : "time")}>{booking ? "Return to my booking" : "See available times"}</button>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
