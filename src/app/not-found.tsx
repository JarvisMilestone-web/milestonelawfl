import type { Metadata } from "next";
import { CalendarDays, CircleHelp, House, Phone, Receipt } from "lucide-react";
import { PageHero, RowLink } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="page-warm">
      <PageHero
        eyebrow={["Page not found"]}
        title={
          <>
            That page has <em>moved or gone.</em>
          </>
        }
        lede="The address may be from the firm's earlier website. These are the pages people look for most, and search (Ctrl K) covers the rest."
      />
      <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
        <div className="panel panel-pad">
          <RowLink href="/" icon={House} title="Home" sub="Start from the front door" />
          <RowLink href="/schedule/" icon={CalendarDays} title="Book a free 20-minute call" sub="An attorney calls you" />
          <RowLink href="/pricing/" icon={Receipt} title="Fees" sub="Every published flat fee" />
          <RowLink href="/faq/" icon={CircleHelp} title="Common questions" sub="Plain answers before you call" />
        </div>
        <div className="panel-navy panel-pad self-start">
          <p className="eyebrow">Prefer a person?</p>
          <a href={`tel:${SITE.phones.broward.tel}`} className="mt-4 flex items-center gap-3 font-serif text-[2.8rem] leading-none text-white no-underline hover:text-gold-300">
            <Phone size={26} aria-hidden className="text-gold-300" />
            {SITE.phones.broward.display}
          </a>
          <p className="mt-4 text-white/75">{SITE.hoursLong}</p>
        </div>
      </div>
    </div>
  );
}
