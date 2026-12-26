"use client";

import { useRestAlert } from "../use-rest-alert";

/** Gives the reminders while the app is open, on whichever screen (ADR 0035). Shows nothing. */
export function ReminderRunner({ userId }: Readonly<{ userId: string }>) {
  useRestAlert(userId);
  return null;
}
