"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, Phone, Search, X } from "lucide-react";
import { isReviewed, languageHref } from "@/lib/language-pages";
import { LANGUAGES, NAV, SITE } from "@/lib/site";
import type { NavGroup } from "@/lib/site";

// The search dialog is loaded the first time it is opened.
const CommandPalette = dynamic(() => import("./CommandPalette"), { ssr: false });

function Wordmark({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link href="/" onClick={onNavigate} className="group shrink-0 no-underline" aria-label={`${SITE.shortName}, home`}>
      {/* The name steps down on narrow phones so the bar never runs wider than the screen. */}
      <span className="block font-serif text-[1.1rem] leading-none tracking-tight text-navy-900 min-[360px]:text-[1.34rem] min-[400px]:text-[1.5rem] sm:text-[1.72rem]">
        Muroff, Milestone &amp; Milestone
      </span>
      <span className="mt-1.5 block text-[0.62rem] font-bold uppercase tracking-[0.26em] text-gold-700">
        Attorneys at Law
      </span>
    </Link>
  );
}

function DesktopMenu({ group, pathname }: { group: NavGroup; pathname: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = `menu-${group.label.toLowerCase().replace(/\s+/g, "-")}`;
  const current = group.items?.some((i) => i.href === pathname) ?? false;

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);

  const hold = () => {
    if (timer.current) clearTimeout(timer.current);
  };
  const enter = () => {
    hold();
    setOpen(true);
  };
  const leave = () => {
    hold();
    timer.current = setTimeout(() => setOpen(false), 140);
  };

  return (
    <div
      ref={wrap}
      className="relative"
      onMouseEnter={enter}
      onMouseLeave={leave}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          wrap.current?.querySelector<HTMLButtonElement>("button")?.focus();
        }
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[0.97rem] font-medium transition-colors hover:bg-navy-900/5 ${
          current ? "text-gold-700" : "text-ink-900"
        }`}
      >
        {group.label}
        <ChevronDown size={15} aria-hidden className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute left-1/2 top-full z-50 w-[23rem] -translate-x-1/2 pt-3"
      >
        <ul className="animate-pop rounded-3xl border border-navy-900/10 bg-white p-2 shadow-card-hover">
          {group.items?.map((item) => {
            const inner = (
              <>
                <span className="flex items-center gap-1.5 font-semibold text-navy-900">
                  {item.title}
                  {item.external && <ArrowUpRight size={14} aria-hidden className="text-ink-400" />}
                </span>
                {item.sub && <span className="mt-0.5 block text-sm text-ink-500">{item.sub}</span>}
              </>
            );
            const cls = "block rounded-2xl px-4 py-3 no-underline transition-colors hover:bg-gold-100";
            return (
              <li key={item.href}>
                {item.external ? (
                  <a href={item.href} rel="noopener" className={cls}>
                    {inner}
                  </a>
                ) : (
                  <Link href={item.href} className={cls} aria-current={item.href === pathname ? "page" : undefined}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default function Header() {
  const pathname = usePathname() ?? "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  // Ctrl K (Cmd K on a Mac) opens search from anywhere; "/" does too outside a field.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? "") || (e.target as HTMLElement)?.isContentEditable;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // The phone menu covers the page: stop the page scrolling behind it and
  // return focus to the button that opened it.
  useEffect(() => {
    if (!menuOpen) return;
    const { overflow } = document.body.style;
    const opener = menuButton.current;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[1100] focus:rounded-full focus:bg-navy-900 focus:px-5 focus:py-3 focus:text-white"
      >
        Skip to the main content
      </a>

      {/* Utility bar */}
      <div className="bg-navy-950 text-[0.84rem] text-white/85">
        <div className="container-site flex h-10 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Phone size={14} aria-hidden className="shrink-0 text-white/60" />
            <a href={`tel:${SITE.phones.broward.tel}`} className="whitespace-nowrap text-white/90 no-underline hover:text-white">
              {SITE.phones.broward.display}
            </a>
            <span aria-hidden className="hidden text-white/40 sm:inline">•</span>
            <a href={`tel:${SITE.phones.miamiDade.tel}`} className="hidden whitespace-nowrap text-white/90 no-underline hover:text-white sm:inline">
              {SITE.phones.miamiDade.display}
            </a>
            <span className="ml-3 hidden whitespace-nowrap text-white/70 md:inline">{SITE.hours}</span>
          </div>
          <div className="flex items-center gap-5">
            <ul className="hidden items-center gap-4 lg:flex" aria-label="Languages spoken at the firm">
              {LANGUAGES.map((l) => (
                <li key={l.id}>
                  {l.id === "en" ? (
                    <span className="text-white" lang="en">
                      {l.label}
                    </span>
                  ) : (
                    <Link
                      href={languageHref(l.id)}
                      lang={l.id}
                      title={isReviewed(l.id) ? `This site in ${l.english}` : `Request a call in ${l.english}`}
                      className="text-white/85 no-underline hover:text-white"
                    >
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <a href={SITE.titleSite} rel="noopener" className="flex items-center gap-1 whitespace-nowrap text-white/90 no-underline hover:text-white">
              Milestone Title
              <ArrowUpRight size={14} aria-hidden />
            </a>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <header className="sticky top-0 z-40 border-b border-navy-900/10 bg-ivory-50/95 backdrop-blur">
        <div className="container-site flex h-[4.6rem] items-center justify-between gap-3 sm:gap-6 lg:h-[5.4rem]">
          <Wordmark />

          {/* The full menu needs about 1,100 pixels. Narrower screens get the menu button, so nothing wraps or is cut off. */}
          <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
            {NAV.map((group) =>
              group.items ? (
                <DesktopMenu key={group.label} group={group} pathname={pathname} />
              ) : (
                <Link
                  key={group.label}
                  href={group.href ?? "/"}
                  aria-current={group.href === pathname ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-3.5 py-2 text-[0.97rem] font-medium no-underline transition-colors hover:bg-navy-900/5 ${
                    group.href === pathname ? "text-gold-700" : "text-ink-900"
                  }`}
                >
                  {group.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2 lg:gap-4">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search the site"
              aria-keyshortcuts="Control+K"
              className="flex h-11 items-center gap-2 rounded-full px-3 text-ink-900 transition-colors hover:bg-navy-900/5"
            >
              <Search size={20} aria-hidden />
              <span className="kbd hidden whitespace-nowrap min-[1440px]:inline-flex">Ctrl K</span>
            </button>
            <Link href="/schedule/" className="btn-gold btn-sm hidden whitespace-nowrap !py-3 lg:inline-flex">
              Book a free call
            </Link>
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open the menu"
              aria-expanded={menuOpen}
              className="flex h-11 w-11 items-center justify-center rounded-full text-navy-900 transition-colors hover:bg-navy-900/5 xl:hidden"
            >
              <Menu size={26} aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {/* Phone menu */}
      {menuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-[900] overflow-y-auto bg-ivory-50 animate-fade xl:hidden">
          <div className="container-site flex h-[4.6rem] items-center justify-between">
            <Wordmark onNavigate={() => setMenuOpen(false)} />
            <button
              ref={closeButton}
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close the menu"
              className="flex h-11 w-11 items-center justify-center rounded-full text-navy-900 hover:bg-navy-900/5"
            >
              <X size={26} aria-hidden />
            </button>
          </div>
          <nav className="container-site pb-10" aria-label="Main, on a phone">
            {NAV.map((group) => (
              <div key={group.label} className="border-b border-navy-900/10 py-4">
                {group.items ? (
                  <>
                    <p className="eyebrow">{group.label}</p>
                    <ul className="mt-2">
                      {group.items.map((item) => (
                        <li key={item.href}>
                          {item.external ? (
                            <a href={item.href} rel="noopener" className="flex items-center gap-1.5 py-2 font-serif text-[1.6rem] leading-tight text-navy-900 no-underline">
                              {item.title}
                              <ArrowUpRight size={18} aria-hidden className="text-ink-400" />
                            </a>
                          ) : (
                            <Link href={item.href} onClick={() => setMenuOpen(false)} className="block py-2 font-serif text-[1.6rem] leading-tight text-navy-900 no-underline">
                              {item.title}
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <Link href={group.href ?? "/"} onClick={() => setMenuOpen(false)} className="block py-1 font-serif text-[1.6rem] leading-tight text-navy-900 no-underline">
                    {group.label}
                  </Link>
                )}
              </div>
            ))}
            <div className="border-b border-navy-900/10 py-4">
              <Link href="/contact/" onClick={() => setMenuOpen(false)} className="block py-1 font-serif text-[1.6rem] leading-tight text-navy-900 no-underline">
                Contact
              </Link>
            </div>

            <div className="mt-7 flex flex-col gap-3">
              <Link href="/schedule/" onClick={() => setMenuOpen(false)} className="btn-gold w-full">
                Book a free call
              </Link>
              <a href={`tel:${SITE.phones.broward.tel}`} className="btn-ghost w-full">
                <Phone size={17} aria-hidden />
                {SITE.phones.broward.display}
              </a>
            </div>

            <p className="eyebrow mt-8">Request a call in</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {LANGUAGES.map((l) => (
                <li key={l.id}>
                  <Link href={languageHref(l.id)} lang={l.id} onClick={() => setMenuOpen(false)} className="chip no-underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-ink-500">{SITE.hoursLong}</p>
          </nav>
        </div>
      )}

      {searchOpen && <CommandPalette onClose={closeSearch} />}
    </>
  );
}
