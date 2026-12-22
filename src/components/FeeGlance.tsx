import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fee, figure, lowestIn, money, price } from "@/lib/fees";

/**
 * Six starting points from the fee register, for the home page: the range of
 * work the firm publishes a fee for, each linked to its line on the fees page.
 * Every figure is read from the register.
 */

const single = lowestIn("documents");

const TILES: { href: string; kind: string; name: string; amount: string; sub: string; featured?: boolean }[] = [
  {
    href: "/pricing/#will-package",
    kind: "Package",
    name: fee("will-package").name,
    amount: figure("will-package"),
    sub: "A will and a power of attorney, signed with an attorney",
  },
  {
    href: "/pricing/#estate-plan",
    kind: "Package",
    name: fee("estate-plan").name,
    amount: figure("estate-plan"),
    sub: "A will, power of attorney, healthcare surrogate, living will and HIPAA authorization",
    featured: true,
  },
  {
    href: "/pricing/#trust-package",
    kind: "Package",
    name: fee("trust-package").name,
    amount: figure("trust-package"),
    sub: "A revocable living trust with its will and planning documents",
  },
  {
    href: "/pricing/#fees-documents",
    kind: "On its own",
    name: "Single documents",
    amount: single === null ? "Quote" : `From ${money(single)}`,
    sub: "A will, a trust, a power of attorney or a living will",
  },
  {
    href: "/pricing/#fees-property",
    kind: "Property",
    name: "Deeds and title",
    amount: `From ${figure("deed")}`,
    sub: `Quitclaim, warranty and Lady Bird deeds, plus recording. Title search ${price("title-search")}`,
  },
  {
    href: "/pricing/#closing",
    kind: "Property",
    name: fee("closing").name,
    amount: price("closing"),
    sub: "An attorney for the buyer or the seller of a home",
  },
];

export default function FeeGlance() {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {TILES.map((t) => (
        <li key={t.href} className="flex">
          <Link
            href={t.href}
            className="panel panel-pad group flex w-full flex-col transition duration-200 hover:-translate-y-1 hover:shadow-[0_22px_50px_-24px_rgb(8_21_39_/_0.45)] focus-visible:-translate-y-1"
          >
            <span className="eyebrow">
              {t.kind}
              {t.featured && (
                <>
                  <span aria-hidden className="sep">
                    /
                  </span>
                  Most chosen
                </>
              )}
            </span>
            <span className="mt-3 block font-serif text-[1.7rem] leading-tight text-navy-900">{t.name}</span>
            <span className="mt-2 block font-serif text-[2.5rem] leading-none text-navy-900 sm:text-[2.8rem]">{t.amount}</span>
            <span className="mt-4 block text-[1.02rem] leading-relaxed text-ink-500">{t.sub}</span>
            <span className="mt-auto flex items-center gap-2 pt-6 text-[0.95rem] font-semibold text-navy-900">
              See what it covers
              <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
