import type { Metadata } from "next";
import { Phone } from "lucide-react";
import BookingFlow from "./BookingFlow";

export const metadata: Metadata = {
  title: "Schedule a Free Consultation — Muroff, Milestone & Milestone, P.A.",
  description:
    "Choose a time for a free 20-minute call with a Florida attorney about a will, a trust, a deed or a closing. Hallandale Beach. No obligation.",
};

export default function SchedulePage() {
  return (
    <div className="flex flex-col">
      <section className="section-navy relative overflow-hidden py-14 md:py-16">
        <div className="survey-grid absolute inset-0" aria-hidden />
        <div className="container-site relative text-center">
          <p className="eyebrow">Free consultation · 20 minutes by phone</p>
          <h1 className="mt-4 font-serif text-4xl text-white md:text-6xl">Choose a time to talk</h1>
          <p className="lede mx-auto mt-5 max-w-2xl">
            <Phone size={18} aria-hidden className="mr-1.5 inline align-middle text-gold-300" />
            <a href="tel:9544544522" className="text-gold-300 hover:underline">954.454.4522</a>
            &nbsp;·&nbsp;
            <a href="tel:3056822324" className="text-gold-300 hover:underline">305.682.2324</a>
            &nbsp;·&nbsp;English | Español | Русский | Українська
          </p>
          <div className="mx-auto mt-6 hairline-gold w-24" />
        </div>
      </section>

      <div className="bg-ivory-100">
        <BookingFlow />
      </div>

      <div className="bg-ivory-200 py-4 text-center">
        <p className="container-site text-xs text-ink-500">
          Scheduling a consultation does not create an attorney-client relationship. Please do not send confidential
          information until the firm has confirmed in writing that it represents you.
        </p>
      </div>
    </div>
  );
}
