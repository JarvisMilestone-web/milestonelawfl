import type { Metadata } from "next";
import BookingFlow from "./BookingFlow";

export const metadata: Metadata = {
  title: "Book a free 20-minute call",
  description:
    "Choose a time for a free 20-minute call with a Florida attorney about a will, a trust, a deed or a closing. Hallandale Beach. Booking creates no obligation.",
};

export default function SchedulePage() {
  return (
    <div className="page-warm">
      <BookingFlow />
      <p className="container-site pb-10 text-sm leading-relaxed text-ink-500">
        Scheduling a consultation does not create an attorney-client relationship. Please do not send confidential
        information until the firm has confirmed in writing that it represents you.
      </p>
    </div>
  );
}
