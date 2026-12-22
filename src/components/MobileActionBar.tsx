"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarDays, Phone, Receipt } from "lucide-react";
import { SITE } from "@/lib/site";

/**
 * The three things a phone visitor does most, one thumb away.
 *
 * It appears once the page's own opening buttons have scrolled out of view,
 * so nothing ever sits on top of them, and the footer leaves room for it. It
 * steps aside on the booking page, which has its own buttons.
 */
export default function MobileActionBar() {
  const pathname = usePathname() ?? "/";
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 520);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (pathname.startsWith("/schedule")) return null;
  return (
    <nav
      aria-label="Quick actions"
      aria-hidden={!shown}
      className={`no-print fixed inset-x-0 bottom-0 z-30 border-t border-navy-900/10 bg-ivory-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur transition-transform duration-300 lg:hidden ${
        shown ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
    >
      <ul className="container-site grid grid-cols-[1fr_1fr_1.35fr] items-center gap-2 py-2.5">
        <li>
          <a
            href={`tel:${SITE.phones.broward.tel}`}
            tabIndex={shown ? undefined : -1}
            className="flex h-12 items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-navy-900 no-underline"
          >
            <Phone size={17} aria-hidden />
            Call
          </a>
        </li>
        <li>
          <Link
            href="/pricing/"
            tabIndex={shown ? undefined : -1}
            className="flex h-12 items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-navy-900 no-underline"
          >
            <Receipt size={17} aria-hidden />
            Fees
          </Link>
        </li>
        <li>
          <Link href="/schedule/" tabIndex={shown ? undefined : -1} className="btn-gold btn-sm h-12 w-full">
            <CalendarDays size={17} aria-hidden />
            Book a call
          </Link>
        </li>
      </ul>
    </nav>
  );
}
