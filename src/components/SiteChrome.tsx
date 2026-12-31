"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The public header, footer and phone bar step aside inside the client portal
 * preview and the practice desk's working screens, which have their own
 * frame. Everywhere else they are shown as usual.
 */
export const OWN_FRAME = "/portal/sample";
export const DESK_FRAMES: readonly string[] = ["/desk/intake", "/desk/approvals", "/desk/insights"];

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const framed = pathname.startsWith(OWN_FRAME) || DESK_FRAMES.some((p) => pathname.startsWith(p));
  return framed ? null : <>{children}</>;
}
