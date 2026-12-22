import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import MobileActionBar from "@/components/MobileActionBar";
import SiteChrome from "@/components/SiteChrome";
import { INDEXABLE, SITE, SITE_URL } from "@/lib/site";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter", display: "swap" });
const instrumentSerif = Instrument_Serif({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-serif",
  style: ["normal", "italic"],
  display: "swap",
});

const description =
  "Wills, trusts and real estate law in Hallandale Beach, serving South Florida since 1980. Published flat fees, service in English, Russian and Ukrainian, and a free 20-minute call with an attorney.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE.shortName} | Wills, trusts and real estate law in South Florida`,
    template: `%s | ${SITE.shortName}`,
  },
  description,
  applicationName: SITE.shortName,
  alternates: { canonical: "./" },
  robots: INDEXABLE ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    title: SITE.name,
    description,
    url: SITE_URL,
    siteName: SITE.name,
    type: "website",
    locale: "en_US",
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: `${SITE.shortName}, Attorneys at Law` }],
  },
  twitter: { card: "summary_large_image", title: SITE.name, description, images: ["/og.jpg"] },
  formatDetection: { telephone: true, address: true, email: false },
};

export const viewport: Viewport = {
  themeColor: "#060d1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`}>
      <body className="font-sans">
        <SiteChrome>
          <Header />
        </SiteChrome>
        <main id="main">{children}</main>
        <SiteChrome>
          <Footer />
          <MobileActionBar />
        </SiteChrome>
      </body>
    </html>
  );
}
