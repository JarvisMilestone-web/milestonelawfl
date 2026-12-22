import type { Metadata } from "next";
import CTABanner from "@/components/CTABanner";
import HomeLayers from "@/components/HomeLayers";

export const metadata: Metadata = {
  title: "Does your home fit your plan? The home in four layers",
  description:
    "A sample Florida home in four layers: the current deed, the trust, the recording and what to review when life changes. Pick a layer to see the question to bring to an attorney.",
};

export default function HomeLayersPage() {
  return (
    <>
      <HomeLayers />
      <CTABanner title="Bring the question." subtitle="A free 20-minute call with an attorney. Have the property address and any deed or trust you already hold nearby." />
    </>
  );
}
