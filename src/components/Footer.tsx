import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LANGUAGES, SITE } from "@/lib/site";

const columns: { title: string; links: { href: string; label: string; external?: boolean }[] }[] = [
  {
    title: "Estate planning",
    links: [
      { href: "/wills/", label: "Wills" },
      { href: "/trusts/", label: "Trusts" },
      { href: "/milestone-complete/", label: "The Milestone Complete" },
      { href: "/faq/", label: "Common questions" },
    ],
  },
  {
    title: "Real estate",
    links: [
      { href: "/real-estate-law/", label: "Real estate law" },
      { href: "/new-home/", label: "After buying a home" },
      { href: "/title-company/", label: "Milestone Title" },
      { href: "/realtor-plan/", label: "Realtor legal plan" },
      { href: `${SITE.titleSite}/closing-cost-calculator`, label: "Closing cost calculator", external: true },
      { href: `${SITE.titleSite}/seller-net-sheet`, label: "Seller net sheet", external: true },
    ],
  },
  {
    title: "The firm",
    links: [
      { href: "/attorneys/", label: "Attorneys" },
      { href: "/pricing/", label: "Fees" },
      { href: "/tools/", label: "Tools" },
      { href: "/schedule/", label: "Book a free call" },
      { href: "/contact/", label: "Contact and directions" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="on-dark bg-navy-950 text-white">
      <div className="container-site grid gap-12 py-16 lg:grid-cols-[1.25fr_2fr]">
        <div>
          <p className="font-serif text-[1.9rem] leading-none">Muroff, Milestone &amp; Milestone</p>
          <p className="mt-2 text-[0.62rem] font-bold uppercase tracking-[0.26em] text-gold-300">Attorneys at Law · Since {SITE.since}</p>
          <address className="mt-7 not-italic leading-relaxed text-white/70">
            {SITE.street}
            <br />
            {SITE.city}, {SITE.region} {SITE.postal}
          </address>
          <p className="mt-4 space-y-1">
            <a href={`tel:${SITE.phones.broward.tel}`} className="block text-lg font-semibold text-white no-underline hover:text-gold-300">
              {SITE.phones.broward.display} <span className="text-sm font-normal text-white/50">{SITE.phones.broward.area}</span>
            </a>
            <a href={`tel:${SITE.phones.miamiDade.tel}`} className="block text-lg font-semibold text-white no-underline hover:text-gold-300">
              {SITE.phones.miamiDade.display} <span className="text-sm font-normal text-white/50">{SITE.phones.miamiDade.area}</span>
            </a>
          </p>
          <p className="mt-4 text-sm text-white/60">{SITE.hoursLong}</p>
          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/70" aria-label="Languages spoken at the firm">
            {LANGUAGES.map((l) => (
              <li key={l.id} lang={l.id}>
                {l.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-10 sm:grid-cols-3">
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="font-sans text-[0.78rem] font-bold uppercase tracking-[0.2em] text-gold-300">{col.title}</h2>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.href}>
                    {l.external ? (
                      <a href={l.href} rel="noopener" className="inline-flex items-center gap-1 text-white/75 no-underline transition-colors hover:text-white">
                        {l.label}
                        <ArrowUpRight size={14} aria-hidden className="text-white/45" />
                      </a>
                    ) : (
                      <Link href={l.href} className="text-white/75 no-underline transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Two companies, said plainly */}
      <div className="border-t border-white/10">
        <div className="container-site flex flex-col gap-3 py-7 text-sm text-white/65 md:flex-row md:items-center md:justify-between">
          <p>
            <span className="font-semibold text-white">Two separate companies.</span> The law firm provides legal services.{" "}
            {SITE.titleCompany} provides title and settlement services.
          </p>
          <a href={SITE.titleSite} rel="noopener" className="inline-flex shrink-0 items-center gap-1 font-semibold text-gold-300 no-underline hover:text-gold-200">
            MilestoneTitleFL.com
            <ArrowUpRight size={15} aria-hidden />
          </a>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-site grid gap-6 py-8 text-xs leading-relaxed text-white/50 lg:grid-cols-[1fr_2.2fr]">
          <div>
            <p>
              © {new Date().getFullYear()} {SITE.name} All rights reserved.
            </p>
            <p className="mt-2 flex gap-4">
              <Link href="/privacy/" className="text-white/60 no-underline hover:text-white">
                Privacy
              </Link>
              <Link href="/terms/" className="text-white/60 no-underline hover:text-white">
                Terms
              </Link>
              <Link href="/accessibility-statement/" className="text-white/60 no-underline hover:text-white">
                Accessibility
              </Link>
            </p>
          </div>
          <div className="space-y-2">
            <p>
              Attorney advertising. This website gives general information, not legal advice for any person&apos;s situation.
              Reading it, sending a message or booking a call does not create an attorney-client relationship. Please do not
              send confidential information until the firm has confirmed in writing that it represents you.
            </p>
            <p>
              {SITE.name} and {SITE.titleCompany} are separate companies. Each is responsible only for its own services.
              You may choose any title company. Legal services are engaged directly with the firm under its own written
              scope and published fees.
            </p>
            <p>Photographs on this site are illustrative scenes. They do not show the firm&apos;s attorneys, staff or clients.</p>
          </div>
        </div>
      </div>

      {/* Leaves room for the phone action bar so it never covers the last line. */}
      <div aria-hidden className="h-[4.6rem] lg:hidden" />
    </footer>
  );
}
