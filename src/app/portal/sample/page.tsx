import type { Metadata } from "next";
import PortalApp from "@/components/portal/PortalApp";

export const metadata: Metadata = {
  title: "Sample matter · Client portal preview",
  description: "A sample matter in the client portal preview. Fictional people; nothing is saved or sent.",
  // A sample with fictional people is not something a search engine should list.
  robots: { index: false, follow: false },
};

export default function PortalSamplePage() {
  return <PortalApp />;
}
