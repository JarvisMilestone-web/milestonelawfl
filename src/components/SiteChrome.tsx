"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The public header, footer and phone bar step aside inside the client portal
 * preview, which has its own frame. Everywhere else they are shown as usual.
 */
export const OWN_FRAME = "/portal/sample";

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";
  return pathname.startsWith(OWN_FRAME) ? null : <>{children}</>;
}
