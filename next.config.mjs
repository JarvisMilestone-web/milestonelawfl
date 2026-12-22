/** @type {import('next').NextConfig} */

// Sent with every response. The content policy allows this site's own files
// and nothing else: no third-party scripts, frames, fonts or trackers.
// Next.js writes small inline scripts and styles into each page, so those two
// are allowed inline; everything loaded by address must come from this site.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-src 'none'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const nextConfig = {
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  poweredByHeader: false,

  async headers() {
    // The development server needs script evaluation for hot reload, so the
    // policy is applied to production builds only.
    if (process.env.NODE_ENV !== "production") return [];
    return [
      { source: "/:path*", headers: securityHeaders },
      // Fingerprinted photographs never change: let browsers keep them.
      { source: "/images/opt/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },

  // Addresses the WordPress site used, sent to the page that replaced them.
  async redirects() {
    const moved = [
      ["/about", "/attorneys/"],
      ["/our-attorneys", "/attorneys/"],
      ["/estate-planning-packages", "/pricing/"],
      ["/packages", "/pricing/"],
      ["/fees", "/pricing/"],
      ["/privacy-policy", "/privacy/"],
      ["/accessibility", "/accessibility-statement/"],
      ["/consultation", "/schedule/"],
      ["/book", "/schedule/"],
      ["/shop", "/pricing/"],
      ["/cart", "/pricing/"],
      ["/checkout", "/pricing/"],
      ["/my-account", "/contact/"],
      ["/feed", "/"],
    ];
    return moved.map(([source, destination]) => ({ source: `${source}/`, destination, permanent: true }));
  },
};

export default nextConfig;
