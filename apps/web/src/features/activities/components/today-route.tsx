"use client";

import { useSearchParams } from "next/navigation";
import { DAY_PARAM } from "../routes";
import { TodayScreen } from "./today-screen";

/**
 * Today for the day in the address. The day is read in the browser, so the page is one static file
 * for every day and opens offline from the device (ADR 0025).
 */
export function TodayRoute() {
  const date = useSearchParams().get(DAY_PARAM) ?? undefined;
  return <TodayScreen requestedDate={date} />;
}
