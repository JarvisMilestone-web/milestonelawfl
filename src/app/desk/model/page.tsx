import type { Metadata } from "next";
import MarketingModel from "@/app/desk/model/MarketingModel";

export const metadata: Metadata = {
  title: "Marketing model",
  description: "A planning sum for the firm: what a retained matter would cost at a given monthly spend.",
  // A tool for the people who run the firm, not for visitors or search engines.
  robots: { index: false, follow: false },
};

export default function MarketingModelPage() {
  return <MarketingModel />;
}
