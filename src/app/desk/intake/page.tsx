import type { Metadata } from "next";
import IntakeReview from "@/components/desk/IntakeReview";

export const metadata: Metadata = {
  title: "Intake review · Practice desk",
  description: "A possible name match holds the engagement invitation until a lawyer has looked. A sample file for the firm's staff.",
  // A screen for the people who run the firm, not for visitors or search engines.
  robots: { index: false, follow: false },
};

export default function DeskIntakeReviewPage() {
  return <IntakeReview />;
}
