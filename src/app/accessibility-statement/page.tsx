import type { Metadata } from "next";
import LegalDoc from "@/components/LegalDoc";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Accessibility statement",
  description:
    "How this website is built to be usable by everyone, what is known not to be perfect, and how to tell the firm about a problem.",
};

const measures = [
  "A link at the top of every page that skips to the main content",
  "Every control can be reached and used with a keyboard, with a visible focus outline",
  "One main heading on each page and headings in a logical order",
  "Photographs carry a text description, and decorative icons are hidden from screen readers",
  "Every form field has a visible label, and errors are announced as text",
  "The booking steps move focus to the new heading and announce changes as they happen",
  "The search dialog, menus and tabs follow the standard keyboard patterns",
  "The drawing in the property guide has a text view with the same content",
  "Motion is reduced for visitors whose device asks for that",
  "Text can be zoomed to 200% and pages reflow on a phone without sideways scrolling",
  "The meeting agenda and the fee list print as clean pages",
];

export default function AccessibilityStatementPage() {
  return (
    <LegalDoc
      title={
        <>
          Accessibility <em>statement.</em>
        </>
      }
      updated="December 2026"
      sections={[
        {
          title: "Our commitment",
          body: (
            <p>
              {SITE.name} wants every visitor to be able to read this website, compare fees and book a call, whatever
              device or assistive technology they use.
            </p>
          ),
        },
        {
          title: "The standard we work to",
          body: (
            <p>
              We aim to conform to the Web Content Accessibility Guidelines (WCAG) 2.1 at Level AA. This site has not
              yet had an independent audit, so we describe it as designed to that standard, not certified to it.
            </p>
          ),
        },
        {
          title: "What we have done",
          body: (
            <ul className="space-y-2.5 text-ink-700">
              {measures.map((m) => (
                <li key={m} className="flex gap-3 leading-relaxed">
                  <span aria-hidden className="mt-[0.7rem] h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                  {m}
                </li>
              ))}
            </ul>
          ),
        },
        {
          title: "Known limits",
          body: (
            <p>
              Links to other websites, such as Google Maps, MilestoneTitleFL.com and TrusteeClear, open services we do
              not control. If any part of this website is hard to use, we will give you the same information or
              service by phone.
            </p>
          ),
        },
        {
          title: "Tell us about a problem",
          body: (
            <p>
              Call the office at the numbers below and say what you were trying to do and what got in the way. We try
              to respond to accessibility feedback within two business days.
            </p>
          ),
        },
        {
          title: "Formal complaints",
          body: (
            <p>
              If you are not satisfied with our response, you may contact the U.S. Department of Justice ADA
              Information Line at 1-800-514-0301 (voice) or 1-800-514-0383 (TTY).
            </p>
          ),
        },
      ]}
    />
  );
}
