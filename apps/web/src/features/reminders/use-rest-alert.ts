"use client";

import { useEffect } from "react";
import { useRestEndsAt } from "@/features/gym/use-rest-ends-at";
import { type AppNotification, showNotification } from "@/lib/notifications";
import { useReminderSettings } from "./use-reminder-settings";

/** Tagged by its rest: browsers replace one with the same tag silently, so the next would be missed. */
function restOver(restEndsAt: number): AppNotification {
  return {
    tag: `rest:${String(restEndsAt)}`,
    title: "Rest over",
    body: "Time for your next set.",
    path: "/gym",
  };
}

/**
 * Says when the rest between two sets is over, also from another screen or tab. One timer for the
 * whole rest: browsers slow down repeating timers in hidden tabs.
 */
export function useRestAlert(userId: string): void {
  const { rest } = useReminderSettings();
  const restEndsAt = useRestEndsAt(userId);
  useEffect(() => {
    if (!rest || restEndsAt === null) return;
    const msLeft = restEndsAt - Date.now();
    // A rest that ended before the app was opened is old news.
    if (msLeft <= 0) return;
    const timer = setTimeout(() => void showNotification(restOver(restEndsAt)), msLeft);
    return () => {
      clearTimeout(timer);
    };
  }, [rest, restEndsAt]);
}
