"use client";
import { useMemo, useState } from "react";
import { CalendarRange, Lock } from "lucide-react";
import { deskDay, deskDays } from "@/lib/scheduler/desk-day";
import type { DaySlot } from "@/lib/scheduler/desk-day";
import type { DeskOverview } from "@/lib/scheduler/desk-types";
import { localToUtc } from "@/lib/scheduler/time";

/**
 * "Manage availability": one office day on one line.
 *
 * Staff click an open time to take it off the booking page, and click a
 * blocked time to give it back. A booked call cannot be clicked: the database
 * refuses to block over one, and the grid does not offer it.
 */

export default function DayGrid({
  data,
  busy,
  onBlock,
  onUnblock,
}: {
  data: DeskOverview;
  busy: boolean;
  onBlock: (resourceId: string, start: number, end: number) => void;
  onUnblock: (blockId: string) => void;
}) {
  const tz = data.calendar.timeZone;
  const days = useMemo(() => deskDays(data, 14), [data]);
  const [chosenDay, setChosenDay] = useState("");
  const [chosenLine, setChosenLine] = useState("");
  const [picked, setPicked] = useState<DaySlot | null>(null);

  const key = days.includes(chosenDay) ? chosenDay : (days[0] ?? "");
  const lines = data.resources.filter((r) => r.active);
  const line = lines.find((r) => r.id === chosenLine)?.id ?? lines[0]?.id ?? "";
  const day = useMemo(() => (key && line ? deskDay(data, key, line) : null), [data, key, line]);

  const time = (ms: number) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(ms);
  const dayLabel = (k: string) => {
    const [y, m, d] = k.split("-").map(Number);
    return new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", month: "short", day: "numeric" }).format(localToUtc(y, m, d, 12, 0, tz));
  };

  // A block that was just removed, or a day change, clears the selection.
  const selected = picked && day?.slots.find((s) => s.state === "blocked" && s.blockId === picked.blockId) ? picked : null;

  if (!day) return null;

  const chip = (s: DaySlot) => {
    const label = time(s.start);
    if (s.state === "booked") {
      return (
        <span key={s.start} title={s.ref} className="flex items-center justify-between gap-2 rounded-xl border border-navy-900/10 bg-navy-900/[0.06] px-4 py-3 text-[0.95rem] font-semibold text-ink-500">
          <span>
            {label} · Booked
          </span>
          <span className="flex items-center gap-1.5 text-sm font-medium">
            {s.who}
            <Lock size={13} aria-hidden />
          </span>
        </span>
      );
    }
    if (s.state === "blocked") {
      const on = selected?.blockId === s.blockId;
      return (
        <button
          key={s.start}
          type="button"
          disabled={busy}
          aria-pressed={on}
          onClick={() => setPicked(on ? null : s)}
          className={`rounded-xl border px-4 py-3 text-left text-[0.95rem] font-semibold text-white transition-colors disabled:opacity-60 ${on ? "border-gold-500 bg-navy-900 ring-2 ring-gold-500" : "border-navy-900 bg-navy-900 hover:bg-navy-800"}`}
        >
          {label} · Blocked
        </button>
      );
    }
    if (s.state === "open") {
      return (
        <button
          key={s.start}
          type="button"
          disabled={busy}
          onClick={() => {
            setPicked(null);
            onBlock(line, s.start, s.end);
          }}
          className="rounded-xl border border-navy-900/25 bg-white px-4 py-3 text-left text-[0.95rem] font-semibold text-navy-900 transition-colors hover:border-navy-900 hover:bg-ivory-50 disabled:opacity-60"
        >
          {label} · Open
        </button>
      );
    }
    return (
      <span key={s.start} className="rounded-xl border border-dashed border-navy-900/15 px-4 py-3 text-[0.95rem] font-medium text-ink-400">
        {label} · {s.state === "past" ? "Past" : "Closed"}
      </span>
    );
  };

  const select = "rounded-xl border border-navy-900/20 bg-white px-3.5 py-2.5 text-[0.95rem] font-semibold text-navy-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-500";

  return (
    <section className="mt-12 overflow-hidden rounded-3xl border border-white/12 lg:grid lg:grid-cols-[0.36fr_0.64fr]" aria-labelledby="availability-title">
      <div className="bg-white/[0.045] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-300">Staff only</p>
        <div aria-hidden className="mt-3 h-px w-16 bg-gold-300/70" />
        <h2 id="availability-title" className="mt-5 flex items-center gap-3 font-serif text-[2rem] leading-tight">
          <CalendarRange size={24} aria-hidden className="text-teal-300" />
          Manage availability
        </h2>
        <p className="mt-4 font-semibold">Florida · Eastern time</p>
        <p className="mt-2 text-white/70">
          {data.calendar.durationMin}-minute calls, with {data.calendar.bufferAfterMin} minutes kept free after each.
        </p>
        <p className="mt-6 text-sm leading-relaxed text-white/60">
          Blocking a time takes it off the booking page at once. It never moves or cancels a call that is already booked.
        </p>
      </div>

      <div className="bg-white p-6 text-navy-900 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-serif text-[1.7rem] leading-tight">{lines.length > 1 ? "Line availability" : "Call line availability"}</p>
            <p className="mt-1 text-[0.95rem] text-ink-500">Click an open time to block it. Existing bookings remain protected.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {lines.length > 1 && (
              <label className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">
                Line
                <select className={`${select} mt-1.5 block`} value={line} onChange={(e) => { setChosenLine(e.target.value); setPicked(null); }}>
                  {lines.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="text-xs font-semibold uppercase tracking-[0.1em] text-ink-500">
              Day
              <select className={`${select} mt-1.5 block`} value={key} onChange={(e) => { setChosenDay(e.target.value); setPicked(null); }}>
                {days.map((k) => (
                  <option key={k} value={k}>
                    {dayLabel(k)}
                    {data.closures.some((c) => c.date === k) ? " · closed" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {day.closed && (
          <p className="mt-5 rounded-2xl bg-amber-100 px-5 py-3.5 text-[0.95rem] text-amber-800">
            This date is closed to online booking{day.reason ? `: ${day.reason}` : ""}. Calls already booked on it are still on the calendar.
          </p>
        )}

        {day.slots.length === 0 ? (
          <p className="mt-6 text-ink-500">The office keeps no hours on this day.</p>
        ) : (
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">{day.slots.map(chip)}</div>
        )}

        <div aria-live="polite">
          {selected && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy-900/15 bg-ivory-50 px-5 py-3.5">
              <p className="text-[0.95rem]">
                <span className="font-semibold">
                  Blocked {time(selected.blockStart ?? selected.start)} to {time(selected.blockEnd ?? selected.end)}
                </span>
                {selected.note && <span className="ml-2 text-ink-500">{selected.note}</span>}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  className="rounded-full bg-navy-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-800 disabled:opacity-60"
                  onClick={() => {
                    if (selected.blockId) onUnblock(selected.blockId);
                    setPicked(null);
                  }}
                >
                  Open it again
                </button>
                <button type="button" className="rounded-full border border-navy-900/25 px-4 py-2 text-sm font-semibold text-navy-900 transition-colors hover:border-navy-900" onClick={() => setPicked(null)}>
                  Keep it blocked
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-5 rounded-2xl bg-teal-100 px-5 py-3 text-[0.93rem] text-teal-700">
          {dayLabel(key)} · {day.counts.open} open · {day.counts.booked} booked · {day.counts.blocked} blocked
        </p>
      </div>
    </section>
  );
}
