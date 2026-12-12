import type { components } from "@meridian/contract";
import { useQuery } from "@tanstack/react-query";
import { todayInTimeZone, type CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";

export type Activity = components["schemas"]["Activity"];

// The website loads a day the same way: one page covers any real day's plan.
const DAY_PAGE_SIZE = 100;

export function useMe() {
  const { api } = useServices();
  return useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data, error } = await api.GET("/v1/me");
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      return data;
    },
  });
}

export function useDayActivities(date: CalendarDate | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: ["activities", date],
    enabled: date !== undefined,
    queryFn: async () => {
      const { data, error } = await api.GET("/v1/activities", {
        params: { query: { date: date ?? "", limit: DAY_PAGE_SIZE } },
      });
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      return data.items;
    },
  });
}

/** Today in the user's own time zone, once their profile has loaded. */
export function useToday(): CalendarDate | undefined {
  const me = useMe();
  return me.data ? todayInTimeZone(me.data.timeZone) : undefined;
}
