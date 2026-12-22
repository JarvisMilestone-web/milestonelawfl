"use client";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useAgenda } from "@/lib/agenda";

/** "Add to my call": keeps one of the site's prepared questions for the first call. */
export function AddToAgenda({ id, q, from }: { id: string; q: string; from: string }) {
  const agenda = useAgenda();
  const on = agenda.has(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={!on && agenda.full}
      onClick={() => agenda.toggle({ id, q, from })}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
        on ? "bg-navy-900 text-white" : "bg-gold-100 text-gold-700 hover:bg-gold-200"
      } disabled:opacity-50`}
    >
      {on ? (
        <>
          On my agenda
          <Check size={15} aria-hidden />
        </>
      ) : (
        <>
          Add to my call
          <ArrowRight size={15} aria-hidden />
        </>
      )}
    </button>
  );
}

/** A quiet link that appears once the agenda holds something. */
export function AgendaLink({ className = "" }: { className?: string }) {
  const agenda = useAgenda();
  if (!agenda.ready || agenda.items.length === 0) return null;
  return (
    <Link href="/tools/meeting-planner/?view=summary" className={`link-quiet inline-flex items-center gap-2 ${className}`}>
      My agenda ({agenda.items.length})
      <ArrowRight size={16} aria-hidden />
    </Link>
  );
}
