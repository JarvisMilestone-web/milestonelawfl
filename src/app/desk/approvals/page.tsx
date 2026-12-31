import type { Metadata } from "next";
import Approvals from "@/components/desk/Approvals";

export const metadata: Metadata = {
  title: "Approvals · Practice desk",
  description: "What on the website is waiting for a signature at the firm, read from the site's own switches.",
  // A screen for the people who run the firm, not for visitors or search engines.
  robots: { index: false, follow: false },
};

export default function DeskApprovalsPage() {
  return <Approvals />;
}
