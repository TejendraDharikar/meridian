import type { Metadata } from "next";
import { Suspense } from "react";
import { MoneyRoute } from "@/features/money/components/money-route";

export const metadata: Metadata = { title: "Money · Meridian" };

// The screen reads the month and view from the address in the browser; Suspense keeps the page
// static.
export default function MoneyPage() {
  return (
    <Suspense>
      <MoneyRoute />
    </Suspense>
  );
}
