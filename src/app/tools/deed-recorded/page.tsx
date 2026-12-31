import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileCheck2, Landmark, PenLine } from "lucide-react";
import CTABanner from "@/components/CTABanner";
import RecordDemo from "@/components/RecordDemo";
import { RowFact } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Has the deed been recorded? A sample file",
  description:
    "Work a fictional file from a signed deed to a recording an attorney has checked. See what a client sees while the firm waits for a receipt, what happens when a reference does not match, and what a separate title company can and cannot send.",
};

export default function DeedRecordedPage() {
  return (
    <>
      <RecordDemo />

      <section className="page-warm py-16 sm:py-20 lg:py-24" aria-labelledby="record-shows">
        <div className="container-site grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div>
            <p className="eyebrow">What the example shows</p>
            <h2 id="record-shows" className="display mt-5 !text-[clamp(2.2rem,4vw,3.4rem)]">
              Signed is not <em>recorded.</em>
            </h2>
            <p className="lede mt-6">
              A deed is signed, witnessed and notarized. It is then recorded in the county&apos;s public record, which
              gives notice to everyone else. They are separate events, and the second one leaves a record you can ask
              to see.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/faq/#sign-vs-record" className="btn-ghost">
                Read the answer in full
                <ArrowRight size={17} aria-hidden />
              </Link>
              <Link href="/tools/home-layers/" className="btn-ghost">
                The home in four layers
                <ArrowRight size={17} aria-hidden />
              </Link>
            </div>
          </div>

          <div className="panel panel-pad self-start">
            <h3 className="title-lg">Three things to notice</h3>
            <div className="mt-4">
              <RowFact icon={PenLine} title="A signature moves nothing forward" sub="In the example the file waits for a recording receipt. Time passing does not change it." />
              <RowFact icon={FileCheck2} title="A receipt is checked, not assumed" sub="The file says recorded only after an attorney compares the receipt with the signed deed." />
              <RowFact icon={Landmark} title={`${SITE.titleCompany} is a separate company`} sub="In the example it can send a recording status only if the client allows it, and the client can withdraw that." />
            </div>
            <p className="mt-5 text-sm leading-relaxed text-ink-500">
              An illustration with fictional people and sample numbers. It is not a search of any property record, and
              it does not say what your own deed shows. Ask an attorney which record confirms your change.
            </p>
          </div>
        </div>
      </section>

      <CTABanner title="Ask which record confirms it." subtitle="A free 20-minute call with an attorney. Have the property address and any deed you already hold nearby." />
    </>
  );
}
