import type { MetadataRoute } from "next";
import { PRIVATE_ROUTES } from "@/lib/routes";
import { INDEXABLE, SITE_URL } from "@/lib/site";

/**
 * Search engines may read the firm's own domain. A copy served from
 * vercel.app is closed to them, so the two never compete in results.
 */
export default function robots(): MetadataRoute.Robots {
  if (!INDEXABLE) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", ...PRIVATE_ROUTES] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
