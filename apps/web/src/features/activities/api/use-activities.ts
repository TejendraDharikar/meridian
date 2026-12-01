"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { activityQueries } from "./activity-queries";

export function useDayActivities(date: CalendarDate) {
  return useQuery(activityQueries.day(useApiClient(), date));
}

export function useDaySummary(date: CalendarDate) {
  return useQuery(activityQueries.summary(useApiClient(), date));
}
