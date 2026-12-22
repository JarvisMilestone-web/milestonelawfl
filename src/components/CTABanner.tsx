import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { SITE } from "@/lib/site";

/** The closing invitation on every inner page: book the call or pick up the phone. */
export default function CTABanner({
  title = "Talk it through.",
  subtitle = "Start with a free 20-minute call with an attorney. Keep your questions with you; we only need contact details and an open time.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <section className="section-navy no-print py-16 sm:py-20" aria-label="Book a call">
      <div className="container-site flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="eyebrow">Next step</p>
          <h2 className="mt-3 font-serif text-[2.8rem] leading-none text-white sm:text-[3.6rem]">{title}</h2>
          <p className="lede mt-5">{subtitle}</p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
          <Link href="/schedule/" className="btn-gold">
            Choose a time
            <ArrowRight size={17} aria-hidden />
          </Link>
          <a href={`tel:${SITE.phones.broward.tel}`} className="btn-gold-outline">
            <Phone size={17} aria-hidden />
            {SITE.phones.broward.display}
          </a>
        </div>
      </div>
    </section>
  );
}
