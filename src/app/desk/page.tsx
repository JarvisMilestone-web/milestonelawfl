import type { Metadata } from "next";
import Desk from "./Desk";

export const metadata: Metadata = {
  title: "Staff desk",
  description: "For the firm's staff.",
  robots: { index: false, follow: false },
};

export default function DeskPage() {
  return (
    <section className="section-navy on-dark relative min-h-[80vh] overflow-hidden">
      <div className="survey-grid absolute inset-0" aria-hidden />
      <div className="relative">
        <Desk />
      </div>
    </section>
  );
}
