import type { Plan } from "@/features/plans/types";
import type { Alarm } from "@/lib/alarms";
import { addDays, type CalendarDate, phoneTimeOn } from "@/lib/dates";

/**
 * Days of daily reminders set ahead. Each opening of the app sets them again, so they stop by
 * themselves two weeks after the app was last opened.
 */
export const DAILY_REMINDER_DAYS = 14;
const PLAN_REMINDER_TIME = "09:00";

const isAfter = (now: Date) => (alarm: Alarm) => alarm.at > now;

interface DailyAlarmsInput {
  today: CalendarDate;
  /** On the phone's clock, as `HH:MM`. */
  time: string;
  hasLoggedToday: boolean;
  now: Date;
}

/** One alarm per day, not a repeating one, so that today's can be left out once something is logged. */
export function dailyAlarms({ today, time, hasLoggedToday, now }: DailyAlarmsInput): Alarm[] {
  return Array.from({ length: DAILY_REMINDER_DAYS }, (_, day) => addDays(today, day))
    .filter((date) => !(hasLoggedToday && date === today))
    .map((date) => ({
      id: date,
      at: phoneTimeOn(date, time),
      title: "Nothing logged today",
      body: "Take a minute to add what you did, spent or measured.",
    }))
    .filter(isAfter(now));
}

function alarmsOfPlan({ id, title, startDate, endDate }: Plan): Alarm[] {
  const start = {
    id: `${id}:start`,
    at: phoneTimeOn(startDate, PLAN_REMINDER_TIME),
    title,
    body: "This plan starts today.",
  };
  const dayBeforeEnd = addDays(endDate, -1);
  // A plan of a day or two: "starts today" is enough for that morning.
  if (dayBeforeEnd <= startDate) return [start];
  const end = {
    id: `${id}:end`,
    at: phoneTimeOn(dayBeforeEnd, PLAN_REMINDER_TIME),
    title,
    body: "This plan ends tomorrow.",
  };
  return [start, end];
}

/** The morning a plan starts, and the morning before it ends, for plans not completed yet. */
export function planAlarms(plans: readonly Plan[], now: Date): Alarm[] {
  return plans
    .filter((plan) => plan.completedAt === null)
    .flatMap(alarmsOfPlan)
    .filter(isAfter(now));
}

/** The end of the rest between two sets, if one is running. */
export function restAlarms(restEndsAt: number | null, now: Date): Alarm[] {
  if (restEndsAt === null) return [];
  const alarm = {
    id: "end",
    at: new Date(restEndsAt),
    title: "Rest over",
    body: "Time for your next set.",
    isUrgent: true,
  };
  return [alarm].filter(isAfter(now));
}
