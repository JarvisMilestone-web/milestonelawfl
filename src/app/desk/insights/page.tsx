import type { Metadata } from "next";
import Insights from "@/components/desk/Insights";

export const metadata: Metadata = {
  title: "Insights · Practice desk",
  description: "A sample month of inquiries, followed from a started booking to an engagement. Invented figures.",
  // A screen for the people who run the firm, not for visitors or search engines.
  robots: { index: false, follow: false },
};

export default function DeskInsightsPage() {
  return <Insights />;
}
