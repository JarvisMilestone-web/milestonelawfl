"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CircleDollarSign, Languages, Mail } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import DeskFrame from "@/components/desk/DeskFrame";
import { Dialog, Title, card } from "@/components/portal/PortalViews";
import { Eyebrow } from "@/components/ui";
import { decisions, releaseSummary, settledFees } from "@/lib/practice-desk";

/**
 * "Resolve before publishing": what on the website waits for a signature.
 *
 * The open items are read from the switches the website itself uses, so the
 * list is true the moment the page is built: a translation the firm approves
 * leaves it by itself. Under them sit two fees that used to carry more than
 * one figure and are now settled in the fee register.
 */

interface Item {
  id: string;
  title: string;
  detail: string;
  badge: string;
  open: boolean;
  icon: LucideIcon;
  /** The two versions, and what each column is called. */
  left: { label: string; text: string };
  right: { label: string; text: string };
  href?: string;
}

/** This card runs the full width, so a badge fits beside the text from a tablet up and drops under it on a phone. */
const BADGE_BESIDE = "hidden sm:inline-flex";
const BADGE_UNDER = "mt-2 inline-flex sm:hidden";

const openBadge = "items-center rounded-full border border-gold-500/50 bg-gold-100 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-gold-700";
const doneBadge = "badge-teal !px-3.5 !py-1.5";

export default function Approvals() {
  const list = decisions();
  const summary = releaseSummary(list);
  const items: Item[] = [
    ...list.map((d) => ({
      id: d.id,
      title: d.title,
      detail: d.detail,
      badge: d.open ? d.owner : "Signed off",
      open: d.open,
      icon: d.id === "emails" ? Mail : Languages,
      left: { label: "On the site today", text: d.now },
      right: { label: "Once signed off", text: d.then },
      href: d.href,
    })),
    ...settledFees().map((f) => ({
      id: f.id,
      title: `${f.title} · ${f.figures}`,
      detail: f.detail,
      badge: "Settled",
      open: false,
      icon: CircleDollarSign,
      left: { label: "Beside a package", text: f.now },
      right: { label: "On its own", text: f.then },
      href: `/pricing/#${f.id.replace("fee-", "")}`,
    })),
  ];
  const [selected, setSelected] = useState(items[0].id);
  const [compare, setCompare] = useState(false);
  const item = items.find((i) => i.id === selected) ?? items[0];

  return (
    <DeskFrame
      current="approvals"
      banner={
        <>
          <strong className="font-semibold">Live.</strong> This list is read from the website&apos;s own switches. Signing an item off is a change to the site, made with the firm&apos;s word; nothing on this page publishes anything.
        </>
      }
    >
      <Title eyebrow={["Content release", summary.label]}>
        Resolve <em>before publishing.</em>
      </Title>

      <section className={`${card} mt-7`} aria-label="Items waiting for sign-off, and items settled">
        <div role="group" aria-label="Choose an item to compare">
          {items.map((i) => {
            const on = i.id === item.id;
            const Icon = i.icon;
            const badge = i.open ? openBadge : doneBadge;
            return (
              <button key={i.id} type="button" aria-pressed={on} onClick={() => setSelected(i.id)} className="row w-full !py-5 text-left">
                <span aria-hidden className={`tile transition-colors ${on ? "!bg-navy-900 !text-gold-300" : ""}`}>
                  <Icon size={21} strokeWidth={1.7} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="row-title">{i.title}</span>
                  <span className="row-sub">{i.detail}</span>
                  <span className={`${badge} ${BADGE_UNDER}`}>{i.badge}</span>
                </span>
                <span className={`shrink-0 ${badge} ${BADGE_BESIDE}`}>{i.badge}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="panel-navy mt-5 flex flex-col gap-6 p-6 sm:p-8 lg:mt-6 lg:flex-row lg:items-center lg:justify-between" aria-labelledby="release-title">
        <div className="min-w-0">
          <h2 id="release-title" className="font-serif text-[2.2rem] leading-[1.05] sm:text-[2.6rem]">
            {summary.title}
          </h2>
          <p className="mt-3 text-white/75">{summary.body}</p>
          <p className="mt-2 text-sm text-white/55" aria-live="polite">
            Chosen: {item.title}
          </p>
        </div>
        <button type="button" className="btn-gold shrink-0 self-start lg:self-center" onClick={() => setCompare(true)}>
          Compare versions
          <ArrowRight size={17} aria-hidden />
        </button>
      </section>

      {compare && (
        <Dialog title="Compare versions" onClose={() => setCompare(false)}>
          <Eyebrow parts={[item.open ? "Waiting for sign-off" : item.badge]} className="!text-[0.72rem]" />
          <p className="mt-2 font-serif text-[1.7rem] leading-tight text-navy-900">{item.title}</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-navy-900/10 bg-ivory-50 p-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-500">{item.left.label}</p>
              <p className="mt-2.5 leading-relaxed text-ink-900">{item.left.text}</p>
            </div>
            <div className="rounded-2xl border border-gold-500/40 bg-gold-100/60 p-5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-700">{item.right.label}</p>
              <p className="mt-2.5 leading-relaxed text-ink-900">{item.right.text}</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">{item.detail}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            {item.href && (
              <Link href={item.href} className="btn-navy" target="_blank">
                {item.open ? "Open the draft" : "Open on the fees page"}
                <ArrowUpRight size={16} aria-hidden />
              </Link>
            )}
            <button type="button" className="btn-ghost" onClick={() => setCompare(false)}>
              Close
            </button>
          </div>
        </Dialog>
      )}
    </DeskFrame>
  );
}
