import { useEffect } from "react";
import { usePlans } from "@/features/plans/use-plans";
import { useMe } from "@/features/today/use-today";
import { todayInTimeZone } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { dailyAlarms, planAlarms } from "./reminder-alarms";
import { useLastOpenedAt, useReminderSettings } from "./use-reminders";

function DailySync() {
  const { reminders } = useServices();
  const { dailyTime, lastLoggedAt } = useReminderSettings();
  const openedAt = useLastOpenedAt();
  const timeZone = useMe().data?.timeZone;
  useEffect(() => {
    if (timeZone === undefined) return;
    const now = new Date();
    const today = todayInTimeZone(timeZone, now);
    const hasLoggedToday =
      lastLoggedAt !== null && todayInTimeZone(timeZone, new Date(lastLoggedAt)) === today;
    void reminders.replace("daily", dailyAlarms({ today, time: dailyTime, hasLoggedToday, now }));
  }, [reminders, dailyTime, lastLoggedAt, timeZone, openedAt]);
  return null;
}

function PlanSync() {
  const { reminders } = useServices();
  const plans = usePlans().data;
  useEffect(() => {
    // Not loaded yet: the alarms set last time stay.
    if (plans) void reminders.replace("plans", planAlarms(plans, new Date()));
  }, [reminders, plans]);
  return null;
}

/**
 * Keeps the phone's alarms in step with what the app knows. Renders nothing, and loads nothing
 * for reminders that are off.
 */
export function ReminderSync() {
  const { daily, plans } = useReminderSettings();
  return (
    <>
      {daily ? <DailySync /> : null}
      {plans ? <PlanSync /> : null}
    </>
  );
}
