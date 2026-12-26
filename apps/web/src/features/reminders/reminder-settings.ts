import { z } from "zod";
import type { CalendarDate } from "@/lib/calendar-date";
import { readDeviceValue, REMINDERS_STORAGE_KEY, writeDeviceValue } from "@/lib/device-storage";

const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Kept in this browser, not on the server: each device reminds by its own settings. */
const reminderSettingsSchema = z.object({
  daily: z.boolean(),
  /** When the daily reminder comes, on the user's clock, as `HH:MM`. */
  dailyTime: z.string().regex(CLOCK_TIME),
  plans: z.boolean(),
  rest: z.boolean(),
  /** The day's checks already made, so none is made again by a reload or another tab. */
  checked: z.object({ date: z.string(), names: z.array(z.string()) }),
});

export type ReminderSettings = z.infer<typeof reminderSettingsSchema>;
export type ReminderKind = "daily" | "plans" | "rest";

/** Everything is off until the user turns it on. */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  daily: false,
  dailyTime: "20:00",
  plans: false,
  rest: false,
  checked: { date: "", names: [] },
};

export function isClockTime(value: string): boolean {
  return CLOCK_TIME.test(value);
}

export function parseReminderSettings(saved: unknown): ReminderSettings {
  const result = reminderSettingsSchema.safeParse(saved);
  return result.success ? result.data : DEFAULT_REMINDER_SETTINGS;
}

export function readReminderSettings(): ReminderSettings {
  return parseReminderSettings(readDeviceValue(REMINDERS_STORAGE_KEY));
}

/** Reads again before writing, so a change made in another tab is kept. */
export function changeReminderSettings(changes: Partial<ReminderSettings>): void {
  writeDeviceValue(REMINDERS_STORAGE_KEY, { ...readReminderSettings(), ...changes });
}

export function isChecked({ checked }: ReminderSettings, date: CalendarDate, name: string) {
  return checked.date === date && checked.names.includes(name);
}

/** Remembers a check for the rest of that day. Earlier days are dropped. */
export function markChecked(date: CalendarDate, name: string): void {
  const { checked } = readReminderSettings();
  const names = checked.date === date ? checked.names : [];
  changeReminderSettings({ checked: { date, names: [...names, name] } });
}
