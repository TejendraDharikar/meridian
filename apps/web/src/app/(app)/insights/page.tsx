import type { Metadata } from "next";
import { Suspense } from "react";
import { InsightsRoute } from "@/features/insights/components/insights-route";

export const metadata: Metadata = { title: "Insights · Meridian" };

// The screen reads the week from the address in the browser; Suspense keeps the page static.
export default function InsightsPage() {
  return (
    <Suspense>
      <InsightsRoute />
    </Suspense>
  );
}
