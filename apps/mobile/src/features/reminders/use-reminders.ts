import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { useServices } from "@/lib/services";
import { restAlarms } from "./reminder-alarms";
import type { ReminderSettings } from "./reminder-settings";

export function useReminderSettings(): ReminderSettings {
  const { reminders } = useServices();
  return useSyncExternalStore(reminders.subscribe, reminders.settings);
}

/** When the app last came to the front. Changes each time, so effects can run again. */
export function useLastOpenedAt(): number {
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") setOpenedAt(Date.now());
    });
    return () => {
      subscription.remove();
    };
  }, []);
  return openedAt;
}

/**
 * Rings when the rest is over, even with the screen locked. Null cancels it; undefined, while the
 * workout is still being read, leaves it as it is.
 */
export function useRestAlarm(restEndsAt: number | null | undefined): void {
  const { reminders } = useServices();
  const { rest } = useReminderSettings();
  useEffect(() => {
    if (!rest || restEndsAt === undefined) return;
    void reminders.replace("rest", restAlarms(restEndsAt, new Date()));
  }, [reminders, rest, restEndsAt]);
}
