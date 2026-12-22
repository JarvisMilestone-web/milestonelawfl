import type { Metadata } from "next";
import CTABanner from "@/components/CTABanner";
import LifePlanner from "@/components/LifePlanner";

export const metadata: Metadata = {
  title: "What's changing? Plan your first call",
  description:
    "Start from what is changing: buying a home, reviewing a trust or planning for family. See the questions to bring, what to have with you and the published fees that usually come up. Nothing is typed and nothing is sent.",
};

export default function WhatsChangingPage() {
  return (
    <>
      <LifePlanner />
      <CTABanner title="Bring the questions." subtitle="A free 20-minute call with an attorney. Your agenda stays in your browser; print it or keep it open during the call." />
    </>
  );
}
