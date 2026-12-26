import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  changeReminderSettings,
  DEFAULT_REMINDER_SETTINGS,
  isChecked,
  isClockTime,
  markChecked,
  readReminderSettings,
} from "@/features/reminders/reminder-settings";
import { REMINDERS_STORAGE_KEY } from "@/lib/device-storage";
import { forgetSavedData } from "@/lib/saved-data";

describe("reminder settings", () => {
  it("start with every reminder off and keep what is changed", () => {
    expect(readReminderSettings()).toEqual(DEFAULT_REMINDER_SETTINGS);

    changeReminderSettings({ daily: true });
    changeReminderSettings({ dailyTime: "21:30" });

    expect(readReminderSettings()).toMatchObject({ daily: true, dailyTime: "21:30", rest: false });
  });

  it("fall back to off when the saved copy is damaged", () => {
    localStorage.setItem(
      REMINDERS_STORAGE_KEY,
      JSON.stringify({ daily: true, dailyTime: "25:00" }),
    );

    expect(readReminderSettings()).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it("are removed when the device's data is forgotten, as on logging out", () => {
    changeReminderSettings({ rest: true });

    forgetSavedData(new QueryClient());

    expect(localStorage.getItem(REMINDERS_STORAGE_KEY)).toBeNull();
  });

  it("remember the checks of one day only", () => {
    markChecked("2026-12-26", "plans");
    markChecked("2026-12-26", "daily");
    expect(isChecked(readReminderSettings(), "2026-12-26", "plans")).toBe(true);

    markChecked("2026-12-27", "plans");
    expect(isChecked(readReminderSettings(), "2026-12-27", "daily")).toBe(false);
    expect(isChecked(readReminderSettings(), "2026-12-26", "daily")).toBe(false);
  });

  it("accept only times of the day", () => {
    expect(["00:00", "23:59"].every(isClockTime)).toBe(true);
    expect(["", "24:00", "8:00", "20:60"].some(isClockTime)).toBe(false);
  });
});
