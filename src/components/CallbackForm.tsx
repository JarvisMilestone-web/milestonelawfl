"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, CircleCheck, Phone } from "lucide-react";
import { LANGUAGES, SITE } from "@/lib/site";

/**
 * A request for the office to call back.
 *
 * It asks for a first name, a phone number, a broad topic and a language:
 * nothing about the matter itself. The request is acknowledged only after the
 * server has stored it and returned a reference. If online requests are not
 * open, the form steps aside and shows the phone numbers.
 */

const TOPICS = [
  { id: "wills-trusts", label: "Wills and trusts" },
  { id: "real-estate", label: "Real estate" },
  { id: "deed-review", label: "A deed or a transfer" },
  { id: "help-me-choose", label: "Not sure yet" },
] as const;

type State = "checking" | "open" | "closed" | "sending" | "done";

export default function CallbackForm() {
  const [state, setState] = useState<State>("checking");
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState<string>("wills-trusts");
  const [language, setLanguage] = useState<string>("en");
  const [problem, setProblem] = useState("");
  const [ref, setRef] = useState("");
  const key = useRef("");
  const result = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    let alive = true;
    fetch("/api/schedule/availability/", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { callbacks?: boolean } | null) => {
        if (alive) setState(data?.callbacks === true ? "open" : "closed");
      })
      .catch(() => alive && setState("closed"));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (state === "done") result.current?.focus();
  }, [state]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setProblem("");
    if (!firstName.trim()) return setProblem("Please enter a first name.");
    if (phone.replace(/\D/g, "").length < 10) return setProblem("Please enter a phone number with its area code.");
    // The same key is sent again on a retry, so one request is never stored twice.
    key.current ||= crypto.randomUUID();
    setState("sending");
    try {
      const res = await fetch("/api/schedule/callbacks/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ firstName: firstName.trim(), phone, topic, language, idempotencyKey: key.current }),
      });
      const data = (await res.json().catch(() => ({}))) as { ref?: string; error?: string; field?: string; message?: string };
      if (res.ok && data.ref) {
        setRef(data.ref);
        setState("done");
        return;
      }
      if (data.error === "closed") {
        setState("closed");
        return;
      }
      setProblem(
        data.error === "invalid" && data.field === "phone"
          ? "That phone number does not look complete. Please check it."
          : data.error === "slow-down" && data.message
            ? data.message
            : `We could not record your request. Please call ${SITE.phones.broward.display}.`,
      );
      setState("open");
    } catch {
      setProblem(`We could not reach the office system. Please call ${SITE.phones.broward.display}.`);
      setState("open");
    }
  }

  if (state === "done") {
    return (
      <div ref={result} tabIndex={-1} role="status" className="outline-none">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-teal-100 text-teal-700">
          <CircleCheck size={28} aria-hidden />
        </span>
        <h3 className="mt-5 font-serif text-[2.2rem] leading-tight text-navy-900">Your request is recorded.</h3>
        <p className="mt-3 leading-relaxed text-ink-700">
          Reference <strong className="font-semibold text-navy-900">{ref}</strong>. The office will call {firstName.trim()} at the
          number you gave during office hours, {SITE.hoursLong}.
        </p>
        <p className="notice-amber mt-6 text-[0.97rem]">
          This is not an appointment and does not protect a deadline. If something is due soon, call{" "}
          <a href={`tel:${SITE.phones.broward.tel}`} className="font-semibold text-amber-800 underline underline-offset-4">
            {SITE.phones.broward.display}
          </a>{" "}
          now.
        </p>
      </div>
    );
  }

  if (state === "closed") {
    return (
      <div role="status">
        <h3 className="font-serif text-[2rem] leading-tight text-navy-900">Please call the office.</h3>
        <p className="mt-3 leading-relaxed text-ink-700">
          Online callback requests are not open right now. A person answers during office hours, {SITE.hoursLong}.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a href={`tel:${SITE.phones.broward.tel}`} className="btn-gold">
            <Phone size={17} aria-hidden />
            {SITE.phones.broward.display}
          </a>
          <a href={`tel:${SITE.phones.miamiDade.tel}`} className="btn-ghost">
            <Phone size={17} aria-hidden />
            {SITE.phones.miamiDade.display}
          </a>
        </div>
      </div>
    );
  }

  const busy = state === "sending" || state === "checking";
  return (
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-navy-900" htmlFor={`${id}-name`}>
          First name
          <input id={`${id}-name`} className="field mt-2 font-normal" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={80} required />
        </label>
        <label className="block text-sm font-semibold text-navy-900" htmlFor={`${id}-phone`}>
          Phone
          <input id={`${id}-phone`} className="field mt-2 font-normal" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} required />
        </label>
        <label className="block text-sm font-semibold text-navy-900" htmlFor={`${id}-topic`}>
          What is it about?
          <select id={`${id}-topic`} className="field mt-2 font-normal" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-navy-900" htmlFor={`${id}-lang`}>
          Preferred language
          <select id={`${id}-lang`} className="field mt-2 font-normal" value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="mt-5 text-sm leading-relaxed text-ink-500">
        That is all we need to call you. Please leave out the facts of your matter and the names of other people. A
        callback request does not create an attorney-client relationship.
      </p>
      <p role="alert" className={`mt-4 text-[0.97rem] font-semibold text-danger-600 ${problem ? "" : "hidden"}`}>
        {problem}
      </p>
      <button type="submit" className="btn-gold mt-6" disabled={busy}>
        {state === "sending" ? "Recording your request" : "Request a callback"}
        <ArrowRight size={17} aria-hidden />
      </button>
    </form>
  );
}
