"use client";

import { useDayReminders } from "../use-day-reminders";
import { useRestAlert } from "../use-rest-alert";

interface ReminderRunnerProps {
  user: { id: string; timeZone: string };
}

/** Gives the reminders while the app is open, on whichever screen (ADR 0035). Shows nothing. */
export function ReminderRunner({ user }: Readonly<ReminderRunnerProps>) {
  useRestAlert(user.id);
  useDayReminders(user.timeZone);
  return null;
}
