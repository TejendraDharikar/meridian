"use client";

import { useEffect } from "react";
import type { ApiClient } from "@/lib/api-client";
import { useApiClient } from "@/lib/api-client-context";
import { clockTimeInTimeZone, todayInTimeZone } from "@/lib/calendar-date";
import { notificationAccess, showNotification } from "@/lib/notifications";
import { type DayCheck, dayChecks } from "./day-checks";
import { isChecked, markChecked, readReminderSettings } from "./reminder-settings";
import { useReminderSettings } from "./use-reminder-settings";

const CHECK_EVERY_MS = 30_000;

/** Makes the check if its time has come and it was not made yet today, in any tab. */
async function runWhenDue(
  check: DayCheck,
  api: ApiClient,
  timeZone: string,
  signal: AbortSignal,
): Promise<void> {
  const now = new Date();
  const today = todayInTimeZone(timeZone, now);
  const isDone = () => isChecked(readReminderSettings(), today, check.name);
  if (clockTimeInTimeZone(timeZone, now) < check.time || isDone()) return;
  const found = await check.find(api, today, signal);
  // While waiting, the user may have logged out, or another tab may have made this check.
  if (signal.aborted || isDone()) return;
  markChecked(today, check.name);
  await Promise.all(found.map(showNotification));
}

/**
 * Gives the daily and plan reminders. Looks at the clock regularly instead of setting one long
 * timer, so a reminder due while the computer slept or Meridian was closed still comes that day.
 */
export function useDayReminders(timeZone: string): void {
  const api = useApiClient();
  const { daily, dailyTime, plans } = useReminderSettings();
  useEffect(() => {
    if (!daily && !plans) return;
    const stop = new AbortController();
    const runDueChecks = () => {
      // Not marked as made without permission, so they come once it is given.
      if (notificationAccess() !== "granted") return;
      for (const check of dayChecks(readReminderSettings())) {
        // Offline, or the API is down: the next look tries again.
        runWhenDue(check, api, timeZone, stop.signal).catch(() => undefined);
      }
    };
    runDueChecks();
    const timer = setInterval(runDueChecks, CHECK_EVERY_MS);
    document.addEventListener("visibilitychange", runDueChecks);
    return () => {
      stop.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", runDueChecks);
    };
  }, [api, timeZone, daily, dailyTime, plans]);
}
