"use client";

import { useState } from "react";
import { SwitchField } from "@/components/ui/switch-field";
import { WarningNote } from "@/components/ui/warning-note";
import { askForNotifications } from "@/lib/notifications";
import { changeReminderSettings, type ReminderKind } from "../reminder-settings";
import { useNotificationAccess } from "../use-notification-access";
import { DailyTimeField } from "./daily-time-field";
import { useReminderSettings } from "../use-reminder-settings";

const BLOCKED =
  "Your browser is blocking Meridian's notifications. Allow them in the browser's settings for this site, then try again.";
const NOT_ANSWERED = "To turn this on, choose Allow when your browser asks about notifications.";

/** Which reminders this browser gives. Saved and applied at once. */
export function ReminderSwitches() {
  const settings = useReminderSettings();
  const access = useNotificationAccess();
  const [wasRefused, setWasRefused] = useState(false);
  const isAnyOn = settings.daily || settings.plans || settings.rest;

  const turn = async (kind: ReminderKind, isOn: boolean) => {
    const isAllowed = !isOn || (await askForNotifications()) === "granted";
    setWasRefused(!isAllowed);
    if (isAllowed) changeReminderSettings({ [kind]: isOn });
  };
  const switchFor = (kind: ReminderKind) => ({
    isOn: settings[kind],
    onChange: (isOn: boolean) => void turn(kind, isOn),
  });

  if (access === "unsupported") {
    return <p className="text-ink/75">This browser cannot show notifications from Meridian.</p>;
  }
  // Also when a reminder is on but the permission was taken back later.
  const needsPermission = access !== "granted" && (wasRefused || isAnyOn);

  return (
    <div className="flex flex-col gap-4">
      {needsPermission ? (
        <WarningNote>{access === "denied" ? BLOCKED : NOT_ANSWERED}</WarningNote>
      ) : null}
      <div className="flex flex-col divide-y divide-ink/10">
        <SwitchField
          label="Daily reminder"
          hint="When nothing was logged that day"
          {...switchFor("daily")}
        >
          <DailyTimeField key={settings.dailyTime} savedTime={settings.dailyTime} />
        </SwitchField>
        <SwitchField
          label="Plans"
          hint="At 9:00 am, the day a plan starts and the day before it ends"
          {...switchFor("plans")}
        />
        <SwitchField
          label="Rest timer"
          hint="When your rest between sets is over, even from another tab"
          {...switchFor("rest")}
        />
      </div>
      <p className="text-sm text-ink/75">
        Saved in this browser. Reminders come only while Meridian is open in a tab, and logging out
        turns them off.
      </p>
    </div>
  );
}
