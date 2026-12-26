import { z } from "zod";

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Kept on the phone, not on the server: each phone rings by its own settings. */
export const reminderSettingsSchema = z.object({
  daily: z.boolean(),
  /** When the daily reminder comes, on the phone's clock, as `HH:MM`. */
  dailyTime: z.string().regex(CLOCK_TIME),
  plans: z.boolean(),
  rest: z.boolean(),
  /** When something was last logged on this phone, as an ISO time. */
  lastLoggedAt: z.iso.datetime().nullable(),
});

export type ReminderSettings = z.infer<typeof reminderSettingsSchema>;

export const REMINDER_KINDS = ["daily", "plans", "rest"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** Everything is off until the user turns it on. */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  daily: false,
  dailyTime: "20:00",
  plans: false,
  rest: false,
  lastLoggedAt: null,
};
