import type { Insights } from "@/features/insights/types";
import type { Plan } from "@/features/plans/types";
import type { ApiClient } from "@/lib/api-client";
import { addDays, type CalendarDate } from "@/lib/calendar-date";
import type { AppNotification } from "@/lib/notifications";
import type { ReminderSettings } from "./reminder-settings";

const PLAN_CHECK_TIME = "09:00";
/** The contract's maximum page size, far more plans than anyone has in progress at once. */
const PLAN_LIMIT = 100;

/** Something looked up once a day, from a set time on. */
export interface DayCheck {
  /** Remembered once made. Holds the time, so a newly chosen time counts as a new check. */
  name: string;
  /** On the user's clock, as `HH:MM`. */
  time: string;
  /** Rejects when the API cannot be reached, and the check is made again later. */
  find: (api: ApiClient, today: CalendarDate, signal: AbortSignal) => Promise<AppNotification[]>;
}

/** Whether an activity was done, or money, a workout or a metric entered, for that day. */
export function hasLoggedOn({ buckets, metrics }: Insights, date: CalendarDate): boolean {
  const day = buckets.findIndex((bucket) => bucket.start === date);
  const totals = buckets[day]?.totals;
  if (!totals) return false;
  const { activitiesDone, workouts, incomeMinor, expenseMinor } = totals;
  return (
    [activitiesDone, workouts, incomeMinor, expenseMinor].some((total) => total !== 0) ||
    metrics.some((metric) => typeof metric.buckets[day] === "number")
  );
}

/** Plans that start today, and plans that end tomorrow. */
export function planNotifications(plans: readonly Plan[], today: CalendarDate): AppNotification[] {
  const messageFor = ({ startDate, endDate }: Plan): string | null => {
    // First, as for a plan of a day or two "starts today" is enough.
    if (startDate === today) return "This plan starts today.";
    return endDate === addDays(today, 1) ? "This plan ends tomorrow." : null;
  };
  return plans.flatMap((plan) => {
    const body = messageFor(plan);
    if (body === null) return [];
    return [{ tag: `plan:${plan.id}:${today}`, title: plan.title, body, path: "/plans" }];
  });
}

const findUnloggedDay: DayCheck["find"] = async (api, today, signal) => {
  const { data } = await api.fetchClient.GET("/v1/insights", {
    signal,
    params: { query: { period: "WEEK", date: today } },
  });
  if (!data) throw new Error("Could not check what was logged today");
  if (hasLoggedOn(data, today)) return [];
  return [
    {
      tag: `daily:${today}`,
      title: "Nothing logged today",
      body: "Take a minute to add what you did, spent or measured.",
      path: "/today",
    },
  ];
};

const findPlans: DayCheck["find"] = async (api, today, signal) => {
  const { data } = await api.fetchClient.GET("/v1/plans", {
    signal,
    // A plan starting today or ending tomorrow is in progress, unless it is already done.
    params: { query: { status: "IN_PROGRESS", limit: PLAN_LIMIT } },
  });
  if (!data) throw new Error("Could not check today's plans");
  return planNotifications(data.items, today);
};

/** The day's checks for the reminders that are on. */
export function dayChecks({ daily, dailyTime, plans }: ReminderSettings): DayCheck[] {
  return [
    ...(daily ? [{ name: `daily ${dailyTime}`, time: dailyTime, find: findUnloggedDay }] : []),
    ...(plans ? [{ name: "plans", time: PLAN_CHECK_TIME, find: findPlans }] : []),
  ];
}
