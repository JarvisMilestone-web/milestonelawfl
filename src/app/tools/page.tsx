import type { Metadata } from "next";
import { Calculator, CircleHelp, ClipboardCheck, FileCheck2, Layers, ListChecks, Orbit, Receipt } from "lucide-react";
import { AgendaLink } from "@/components/AgendaButton";
import CTABanner from "@/components/CTABanner";
import { PageHero, RowLink } from "@/components/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Tools",
  description:
    "Free tools from Muroff, Milestone & Milestone: a meeting planner, a preparation list, the home in four layers, a sample recording file, a fee scope builder and plain answers. They run in your browser and send nothing to the firm.",
};

export default function ToolsPage() {
  return (
    <>
      <div className="page-warm">
        <PageHero
          eyebrow={["Tools", "Nothing to sign up for"]}
          title={
            <>
              Arrive with <em>good questions.</em>
            </>
          }
          lede="Each tool runs in your browser. Nothing you tick or type is sent to the firm, and none of them tells you which document you need."
        >
          <p className="mt-6">
            <AgendaLink className="text-[1.05rem]" />
          </p>
        </PageHero>

        <div className="container-site grid gap-6 pb-16 lg:grid-cols-2 lg:gap-8 lg:pb-24">
          <section className="panel panel-pad" aria-labelledby="prepare">
            <h2 id="prepare" className="title-lg">
              Prepare for the call
            </h2>
            <div className="mt-4">
              <RowLink href="/tools/whats-changing/" icon={Orbit} title="What's changing?" sub="Start from a new home, a trust or your family" />
              <RowLink href="/tools/meeting-planner/" icon={ListChecks} title="Meeting planner" sub="A will, a trust or both? Build the agenda you bring" />
              <RowLink href="/tools/home-layers/" icon={Layers} title="The home in four layers" sub="Deed, trust, recording and aftercare, on a sample home" />
              <RowLink href="/tools/deed-recorded/" icon={FileCheck2} title="Has the deed been recorded?" sub="Work a sample file from signing to proof" />
              <RowLink href="/tools/what-to-bring/" icon={ClipboardCheck} title="What to have ready" sub="A list for the first call and for signing day" />
              <RowLink href="/faq/" icon={CircleHelp} title="Common questions" sub="Plain answers, each with the page it comes from" />
            </div>
          </section>

          <section className="panel-navy panel-pad" aria-labelledby="numbers">
            <h2 id="numbers" className="title-lg">
              Work out the numbers
            </h2>
            <div className="mt-4">
              <RowLink href="/pricing/#builder" icon={Receipt} title="Scope builder" sub="Add up the firm's published fees for your own list" />
              <RowLink
                href={`${SITE.titleSite}/closing-cost-calculator`}
                icon={Calculator}
                title="Closing cost calculator"
                sub="A Milestone Title tool, opened on its own site"
                external
              />
              <RowLink href={`${SITE.titleSite}/seller-net-sheet`} icon={Calculator} title="Seller net sheet" sub="A Milestone Title tool, opened on its own site" external />
            </div>
          </section>
        </div>
      </div>
      <CTABanner />
    </>
  );
}
