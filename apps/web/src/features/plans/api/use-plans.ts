"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import { planQueries } from "./plan-queries";

export function usePlans() {
  return useInfiniteQuery(planQueries.list(useApiClient()));
}
