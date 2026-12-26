import type { Metadata } from "next";
import { InsightsScreen } from "@/features/insights/components/insights-screen";

export const metadata: Metadata = { title: "Insights · Meridian" };

export default function InsightsPage() {
  return <InsightsScreen />;
}
