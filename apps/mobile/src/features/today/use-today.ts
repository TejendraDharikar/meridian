import type { components } from "@meridian/contract";
import { useQuery } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import { todayInTimeZone, type CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";

export type Activity = components["schemas"]["Activity"];

// The website loads a day the same way: one page covers any real day's plan.
const DAY_PAGE_SIZE = 100;

/** The cache key of one day's activities, shared by the list and the writes that change it. */
export function dayActivitiesKey(date: CalendarDate | undefined) {
  return ["activities", date] as const;
}

export function useMe() {
  const { api } = useServices();
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      return dataOrThrow(await api.GET("/v1/me"));
    },
  });
}

export function useDayActivities(date: CalendarDate | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: dayActivitiesKey(date),
    enabled: date !== undefined,
    queryFn: async () => {
      const answer = await api.GET("/v1/activities", {
        params: { query: { date: date ?? "", limit: DAY_PAGE_SIZE } },
      });
      return dataOrThrow(answer).items;
    },
  });
}

/** Today in the user's own time zone, once their profile has loaded. */
export function useToday(): CalendarDate | undefined {
  const me = useMe();
  return me.data ? todayInTimeZone(me.data.timeZone) : undefined;
}
