"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, CornerDownLeft, Search } from "lucide-react";
import { search } from "@/lib/search-index";
import type { SearchEntry } from "@/lib/search-index";

/**
 * The search box behind Ctrl K. A dialog with one field: type, move with the
 * arrow keys, press Enter. It searches the site's own pages, tools and fees;
 * nothing typed here leaves the browser.
 */
export default function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  const results = useMemo(() => search(query, 9), [query]);

  // Group consecutive results under their heading, keeping rank order.
  const grouped = useMemo(() => {
    const out: { group: string; items: { entry: SearchEntry; index: number }[] }[] = [];
    results.forEach((entry, index) => {
      const last = out[out.length - 1];
      if (last && last.group === entry.group) last.items.push({ entry, index });
      else out.push({ group: entry.group, items: [{ entry, index }] });
    });
    return out;
  }, [results]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  useEffect(() => setActive(0), [query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  function go(entry: SearchEntry | undefined) {
    if (!entry) return;
    onClose();
    if (entry.external) window.location.href = entry.href;
    else router.push(entry.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Home") {
      setActive(0);
    } else if (e.key === "End") {
      setActive(Math.max(0, results.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === "Tab") {
      // One field and one list: keep focus in the field.
      e.preventDefault();
    }
  }

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-start justify-center bg-navy-950/60 px-4 pt-[12vh] backdrop-blur-sm animate-fade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search the site"
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-navy-900/10 bg-white shadow-card-hover animate-pop"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-navy-900/10 px-5">
          <Search size={20} aria-hidden className="shrink-0 text-ink-400" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${baseId}-list`}
            aria-activedescendant={results.length ? `${baseId}-opt-${active}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search pages, tools and fees"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-16 w-full bg-transparent text-[1.05rem] text-ink-900 outline-none placeholder:text-ink-400"
          />
          <button type="button" onClick={onClose} className="kbd shrink-0 cursor-pointer" aria-label="Close search">
            Esc
          </button>
        </div>

        <ul ref={listRef} id={`${baseId}-list`} role="listbox" aria-label="Results" className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-4 py-8 text-center text-ink-500" role="presentation">
              Nothing matches “{query}”. Try a broader word, or call 954.454.4522.
            </li>
          )}
          {grouped.map(({ group, items }) => (
            <li key={`${group}-${items[0].index}`} role="presentation">
              <p className="px-4 pb-1 pt-3 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-gold-700">
                {query ? group : "Suggested"}
              </p>
              <ul role="presentation">
                {items.map(({ entry, index }) => (
                  <li
                    key={entry.id}
                    id={`${baseId}-opt-${index}`}
                    data-index={index}
                    role="option"
                    aria-selected={index === active}
                    onMouseMove={() => setActive(index)}
                    onClick={() => go(entry)}
                    className={`flex cursor-pointer items-center gap-4 rounded-2xl px-4 py-3 ${
                      index === active ? "bg-gold-100" : ""
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-navy-900">{entry.title}</span>
                      {entry.sub && <span className="block truncate text-sm text-ink-500">{entry.sub}</span>}
                    </span>
                    {entry.external ? (
                      <ArrowUpRight size={16} aria-hidden className="shrink-0 text-ink-400" />
                    ) : (
                      index === active && <CornerDownLeft size={16} aria-hidden className="shrink-0 text-gold-700" />
                    )}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-4 border-t border-navy-900/10 bg-ivory-100 px-5 py-3 text-xs text-ink-500">
          <span className="flex items-center gap-2">
            <span className="kbd">↑</span>
            <span className="kbd">↓</span> to move
            <span className="kbd ml-2">Enter</span> to open
          </span>
          <span className="hidden sm:inline">Searches this site only. Nothing you type is sent anywhere.</span>
        </div>
      </div>
    </div>
  );
}
