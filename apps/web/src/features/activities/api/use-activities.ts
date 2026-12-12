"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import {
  summarizeDay,
  waitingActivityIds,
  withPendingActivityWrites,
} from "../pending-activity-writes";
import type { Activity, ActivityDaySummary, ActivityPage } from "../types";
import { activityQueries } from "./activity-queries";
import { usePendingActivityWrites } from "./use-pending-activity-writes";

/** Every activity cached for any day, so one moved between days offline can still be shown. */
function useCachedActivities(): () => Map<string, Activity> {
  const queryClient = useQueryClient();
  return useCallback(() => {
    const pages = queryClient.getQueriesData<ActivityPage>({ queryKey: activityQueries.allDays() });
    const activities = pages.flatMap(([, page]) => page?.items ?? []);
    return new Map(activities.map((activity) => [activity.id, activity]));
  }, [queryClient]);
}

/** The day's activities, including saves still waiting to reach the server (ADR 0025). */
export function useDayActivities(date: CalendarDate) {
  const writes = usePendingActivityWrites();
  const cachedActivities = useCachedActivities();
  const select = useCallback(
    (page: ActivityPage): ActivityPage => ({
      ...page,
      items: withPendingActivityWrites(page.items, writes, date, cachedActivities()),
    }),
    [writes, date, cachedActivities],
  );
  return useQuery({ ...activityQueries.day(useApiClient(), date), select });
}

/**
 * The day's progress. While saves for the day are waiting, it is worked out from the day's list
 * as they will leave it, so the ring moves at once, even offline.
 */
export function useDaySummary(date: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const writes = usePendingActivityWrites();
  const cachedActivities = useCachedActivities();
  const select = useCallback(
    (summary: ActivityDaySummary): ActivityDaySummary => {
      const page = queryClient.getQueryData(activityQueries.day(api, date).queryKey);
      if (writes.length === 0 || !page) return summary;
      return summarizeDay(
        date,
        withPendingActivityWrites(page.items, writes, date, cachedActivities()),
      );
    },
    [writes, date, queryClient, api, cachedActivities],
  );
  return useQuery({ ...activityQueries.summary(api, date), select });
}

/** IDs of activities with a save still waiting, for their "Waiting to send" label. */
export function useWaitingActivityIds(): ReadonlySet<string> {
  const writes = usePendingActivityWrites();
  return useMemo(() => waitingActivityIds(writes), [writes]);
}
