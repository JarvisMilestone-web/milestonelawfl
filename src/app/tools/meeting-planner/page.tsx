import type { Metadata } from "next";
import MeetingPlanner from "@/components/MeetingPlanner";

export const metadata: Metadata = {
  title: "Meeting planner: a will, a trust or both?",
  description:
    "Build the list of questions to bring to your first call with an attorney. No names, no documents, nothing sent: the list stays in your browser and prints as a one-page agenda.",
};

export default function MeetingPlannerPage() {
  return (
    <div className="page-warm">
      <MeetingPlanner />
    </div>
  );
}
