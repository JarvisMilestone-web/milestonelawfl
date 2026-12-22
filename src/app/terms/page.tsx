import type { Metadata } from "next";
import LegalDoc from "@/components/LegalDoc";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "Terms of use for this website: attorney advertising, no attorney-client relationship, and the limits of the information published here.",
};

export default function TermsPage() {
  return (
    <LegalDoc
      title={
        <>
          Terms <em>of use.</em>
        </>
      }
      updated="December 2026"
      sections={[
        {
          title: "Attorney advertising",
          body: (
            <p>
              This website is operated by {SITE.name} and is attorney advertising. The hiring of a lawyer is an
              important decision that should not be based solely upon advertisements.
            </p>
          ),
        },
        {
          title: "No attorney-client relationship",
          body: (
            <p>
              The information on this website is for general informational purposes only. Nothing on this site should
              be taken as legal advice for any individual case or situation. Viewing this website, requesting a
              callback or scheduling a consultation does not create an attorney-client relationship.
            </p>
          ),
        },
        {
          title: "The tools on this site",
          body: (
            <p>
              The fee builder and similar tools add up published fees or help you prepare questions. They do not give
              legal advice, do not say which documents a person needs and are not a quote. Your scope and fee are set
              out in a written agreement with the firm.
            </p>
          ),
        },
        {
          title: "No guarantee of results",
          body: (
            <p>
              Past results do not guarantee future outcomes. Every legal matter is different and must be evaluated on
              its own facts and circumstances.
            </p>
          ),
        },
        {
          title: "Use of this website",
          body: (
            <p>
              You may use this website for personal, informational purposes. You may not reproduce, distribute or use
              the content for commercial purposes without our written consent.
            </p>
          ),
        },
        {
          title: "Limitation of liability",
          body: (
            <p>
              {SITE.name} makes no warranties or representations about the accuracy or completeness of the content on
              this website. We are not liable for any damages arising from the use of or reliance on the information
              provided.
            </p>
          ),
        },
        {
          title: "Two separate companies",
          body: (
            <p>
              {SITE.name} and {SITE.titleCompany} are separate companies. Each is responsible only for its own
              services, and neither is liable for the services of the other.
            </p>
          ),
        },
        {
          title: "External links",
          body: (
            <p>
              This website may contain links to external websites. We do not control or endorse those sites and are not
              responsible for their content or privacy practices.
            </p>
          ),
        },
        {
          title: "Governing law",
          body: (
            <p>
              These terms are governed by the laws of the State of Florida. Any disputes shall be resolved in the
              courts of Broward County, Florida.
            </p>
          ),
        },
      ]}
    />
  );
}
