import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import type { InsightPeriod } from "./types";

export const INSIGHTS_KEY = ["insights"] as const;

/** One week, month or year across the app. The last period stays while the next one loads. */
export function useInsights(period: InsightPeriod, date: CalendarDate | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: [...INSIGHTS_KEY, period, date],
    enabled: date !== undefined,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/v1/insights", { params: { query: { period, date: date ?? "" } } }),
      ),
  });
}
