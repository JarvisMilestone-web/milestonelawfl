"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * "My agenda": the questions a visitor decides to bring to the first call.
 *
 * The list lives in this browser only (localStorage). It is never sent to the
 * firm: a visitor prints it or keeps it open during the call. It holds the
 * site's own prepared questions, never anything the visitor typed, so no
 * facts of a matter can end up in it.
 */

export interface AgendaItem {
  id: string;
  q: string;
  /** Where the question came from, shown as a small label. */
  from: string;
}

const KEY = "ms-agenda";
const EVENT = "ms-agenda-change";
export const AGENDA_LIMIT = 8;

function isItem(v: unknown): v is AgendaItem {
  const o = v as AgendaItem;
  return Boolean(o) && typeof o.id === "string" && typeof o.q === "string" && typeof o.from === "string";
}

export function readAgenda(): AgendaItem[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isItem).slice(0, AGENDA_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeAgenda(items: AgendaItem[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, AGENDA_LIMIT)));
  } catch {
    /* a private window may refuse storage; the list then lasts for this page only */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: items }));
}

/** Pure list operations, kept separate so they can be tested without a browser. */
export function withItem(list: AgendaItem[], item: AgendaItem): AgendaItem[] {
  if (list.some((i) => i.id === item.id) || list.length >= AGENDA_LIMIT) return list;
  return [...list, item];
}
export function withoutItem(list: AgendaItem[], id: string): AgendaItem[] {
  return list.filter((i) => i.id !== id);
}

export function useAgenda() {
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setItems(readAgenda());
    setReady(true);
    const sync = () => setItems(readAgenda());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const add = useCallback((item: AgendaItem) => writeAgenda(withItem(readAgenda(), item)), []);
  const remove = useCallback((id: string) => writeAgenda(withoutItem(readAgenda(), id)), []);
  const toggle = useCallback((item: AgendaItem) => {
    const list = readAgenda();
    writeAgenda(list.some((i) => i.id === item.id) ? withoutItem(list, item.id) : withItem(list, item));
  }, []);
  const clear = useCallback(() => writeAgenda([]), []);
  const has = useCallback((id: string) => items.some((i) => i.id === id), [items]);

  return { items, ready, add, remove, toggle, clear, has, full: items.length >= AGENDA_LIMIT };
}
