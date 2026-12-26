"use client";

import { useSearchParams } from "next/navigation";
import { WEEK_PARAM } from "../routes";
import { InsightsScreen } from "./insights-screen";

/**
 * Insights, opened on the week in the address if there is one. It is read in the browser, so the
 * page is one static file and opens offline from the device (ADR 0025).
 */
export function InsightsRoute() {
  const requestedWeek = useSearchParams().get(WEEK_PARAM) ?? undefined;
  // key starts over when the address changes, as from a linked week to the Insights tab.
  return <InsightsScreen key={requestedWeek} requestedWeek={requestedWeek} />;
}
