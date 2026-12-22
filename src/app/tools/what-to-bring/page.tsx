import type { Metadata } from "next";
import CTABanner from "@/components/CTABanner";
import PrepChecklist from "@/components/PrepChecklist";
import { PageHero } from "@/components/ui";

export const metadata: Metadata = {
  title: "What to have ready for your call",
  description:
    "A preparation list that changes with what your call is about: a will, a living trust, a deed, or a purchase or sale. Tick things off, print it, and send nothing: the list stays in your browser.",
};

export default function WhatToBringPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Tools", "Preparation list"]}
          title={
            <>
              Know what to <em>have ready.</em>
            </>
          }
          lede="Say what the call is about and tick what applies to you. The list shows what to have nearby, what the attorney will ask and what to ask the office, for the first call and for signing day."
        />
        <PrepChecklist />
      </div>
      <CTABanner />
    </>
  );
}
