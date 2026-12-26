"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/text-field";
import { changeReminderSettings, isClockTime } from "../reminder-settings";

/**
 * When the daily reminder comes. Saved on leaving the field: while typing, "20:00" passes through
 * times such as "02:00", which would remind at once.
 */
export function DailyTimeField({ savedTime }: Readonly<{ savedTime: string }>) {
  const [time, setTime] = useState(savedTime);
  return (
    <TextField
      type="time"
      label="Remind me at"
      className="sm:max-w-40"
      value={time}
      onChange={(event) => {
        setTime(event.target.value);
      }}
      onBlur={() => {
        if (isClockTime(time)) changeReminderSettings({ dailyTime: time });
        else setTime(savedTime);
      }}
    />
  );
}
