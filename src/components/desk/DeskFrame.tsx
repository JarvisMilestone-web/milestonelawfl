"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, Calculator, ChartNoAxesColumn, Files, LayoutGrid, MessagesSquare, Phone } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DESK_MENU } from "@/lib/practice-desk";
import type { DeskScreen } from "@/lib/practice-desk";
import { SITE } from "@/lib/site";

/**
 * The practice desk's frame: the firm's name down the side, the desk's
 * screens in a menu and one working screen beside it. It is the same frame
 * the client portal preview uses, so the two sides of a matter look like one
 * system.
 */

const ICON: Record<DeskScreen, LucideIcon> = { today: LayoutGrid, intake: Files, approvals: MessagesSquare, insights: ChartNoAxesColumn, model: Calculator };

export default function DeskFrame({ current, banner, children }: { current: DeskScreen; banner: ReactNode; children: ReactNode }) {
  const link = (item: (typeof DESK_MENU)[number], compact = false) => {
    const Icon = ICON[item.id];
    const on = item.id === current;
    return (
      <Link
        key={item.id}
        href={item.href}
        aria-current={on ? "page" : undefined}
        className={
          compact
            ? `inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[0.92rem] font-semibold no-underline transition-colors ${on ? "bg-navy-900 text-white" : "bg-white text-navy-900 hover:bg-navy-900/5"}`
            : `flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[0.95rem] font-medium no-underline transition-colors ${on ? "bg-white/10 text-gold-300" : "text-white/85 hover:bg-white/5 hover:text-white"}`
        }
      >
        <Icon size={compact ? 16 : 18} strokeWidth={1.7} aria-hidden className="shrink-0" />
        <span className="flex-1">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-[#f2f0ea] lg:grid lg:grid-cols-[244px_minmax(0,1fr)]">
      <a href="#desk-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:font-semibold focus:text-navy-900 focus:shadow-card">
        Skip to the screen
      </a>

      <aside className="hidden text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto" style={{ background: "linear-gradient(185deg, #071223 0%, #0b1a2e 52%, #123049 100%)" }}>
        <Link href="/desk/" className="block px-6 pb-7 pt-7 text-white no-underline">
          <span className="block font-serif text-[1.55rem] leading-none">
            Milestone <em className="italic text-gold-300">Law</em>
          </span>
          <span className="mt-2 block text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-gold-300">Practice desk</span>
        </Link>
        <nav aria-label="Practice desk" className="flex-1 space-y-1 px-3">
          {DESK_MENU.map((item) => link(item))}
          <div className="!mt-6 border-t border-white/10 pt-5">
            <a href={`tel:${SITE.phones.broward.tel}`} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] font-medium text-white/85 no-underline transition-colors hover:bg-white/5 hover:text-white">
              <Phone size={18} strokeWidth={1.7} aria-hidden className="shrink-0" />
              <span className="flex-1">{SITE.phones.broward.display}</span>
            </a>
            <Link href="/" className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] font-medium text-white/85 no-underline transition-colors hover:bg-white/5 hover:text-white">
              <ArrowUpRight size={18} strokeWidth={1.7} aria-hidden className="shrink-0" />
              <span className="flex-1">The public site</span>
            </Link>
          </div>
        </nav>
        <p className="px-6 pb-6 pt-4 text-[0.8rem] leading-relaxed text-white/55">For the firm&apos;s staff. Kept out of search engines and the site&apos;s menus.</p>
      </aside>

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-5 sm:px-8 lg:px-10">
          <p className="hidden text-[0.72rem] font-semibold uppercase tracking-[0.16em] text-gold-700 lg:block">{SITE.shortName}</p>
          <Link href="/desk/" className="text-navy-900 no-underline lg:hidden">
            <span className="block font-serif text-[1.4rem] leading-none">
              Milestone <em className="italic text-gold-700">Law</em>
            </span>
            <span className="mt-1 block text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-gold-700">Practice desk</span>
          </Link>
          <p className="flex items-center gap-2.5 text-[0.92rem] font-medium text-ink-900">
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-navy-900 text-xs font-semibold text-white">
              IT
            </span>
            Intake team
          </p>
        </div>

        <nav aria-label="Practice desk" className="flex gap-2 overflow-x-auto px-5 pb-3 pt-2 sm:px-8 lg:hidden">
          {DESK_MENU.map((item) => link(item, true))}
        </nav>

        <div id="desk-content" className="mx-auto max-w-[1120px] px-5 pb-16 pt-4 sm:px-8 lg:px-10 lg:pb-24">
          <p className="mb-7 rounded-2xl bg-teal-100 px-5 py-3 text-[0.93rem] text-teal-700">{banner}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
