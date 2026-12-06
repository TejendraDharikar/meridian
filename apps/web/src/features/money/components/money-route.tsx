"use client";

import { useSearchParams } from "next/navigation";
import { MONTH_PARAM, VIEW_PARAM } from "../routes";
import { MoneyScreen } from "./money-screen";

/**
 * Money for the month and view in the address. They are read in the browser, so the page is one
 * static file for every month and opens offline from the device (ADR 0025).
 */
export function MoneyRoute() {
  const searchParams = useSearchParams();
  return (
    <MoneyScreen
      requestedMonth={searchParams.get(MONTH_PARAM) ?? undefined}
      requestedView={searchParams.get(VIEW_PARAM) ?? undefined}
    />
  );
}
