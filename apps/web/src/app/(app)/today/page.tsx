import type { Metadata } from "next";
import { Suspense } from "react";
import { TodayRoute } from "@/features/activities/components/today-route";

export const metadata: Metadata = { title: "Today · Meridian" };

// The screen reads the day from the address in the browser; Suspense keeps the page static.
export default function TodayPage() {
  return (
    <Suspense>
      <TodayRoute />
    </Suspense>
  );
}
