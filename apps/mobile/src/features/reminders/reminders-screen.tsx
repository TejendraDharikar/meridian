import { useState } from "react";
import { Linking, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TimeField } from "@/components/time-field";
import { useServices } from "@/lib/services";
import { SPACING, useColors } from "@/lib/theme";
import type { ReminderKind } from "./reminder-settings";
import { ReminderSwitch } from "./reminder-switch";
import { useAlarmAccess } from "./use-alarm-access";
import { useReminderSettings } from "./use-reminders";

const BLOCKED = "Android is blocking Meridian's notifications. Allow them in the phone's settings.";
const INEXACT = "Android may ring late. Allow exact alarms, so it rings the moment your rest ends.";

/** Reminders: which ones this phone gives, and when. */
export function RemindersScreen() {
  const colors = useColors();
  const { reminders } = useServices();
  const settings = useReminderSettings();
  const { access, checkAgain } = useAlarmAccess();
  const [wasRefused, setWasRefused] = useState(false);
  const isAnyOn = settings.daily || settings.plans || settings.rest;
  // Also when a reminder is on but the permission was taken back later.
  const isBlocked = access?.isAllowed === false && (wasRefused || isAnyOn);

  const turn = async (kind: ReminderKind, isOn: boolean) => {
    const isAllowed = !isOn || (await reminders.alarms.ask());
    setWasRefused(!isAllowed);
    if (isAllowed) reminders.change({ [kind]: isOn });
    checkAgain();
  };
  const switchFor = (kind: ReminderKind) => ({
    isOn: settings[kind],
    onChange: (isOn: boolean) => void turn(kind, isOn),
  });

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {isBlocked ? (
          <>
            <Notice message={BLOCKED} />
            <Button label="Open settings" onPress={() => void Linking.openSettings()} />
          </>
        ) : null}
        <ReminderSwitch
          name="Daily reminder"
          about="When nothing was logged on this phone that day"
          {...switchFor("daily")}
        >
          <TimeField
            label="Time"
            value={settings.dailyTime}
            onChange={(dailyTime) => {
              reminders.change({ dailyTime });
            }}
          />
        </ReminderSwitch>
        <ReminderSwitch
          name="Plans"
          about="At 9:00 am, the day a plan starts and the day before it ends"
          {...switchFor("plans")}
        />
        <ReminderSwitch
          name="Rest timer"
          about="Rings when your rest between sets is over, even with the screen locked"
          {...switchFor("rest")}
        >
          {access && access.timing !== "exact" ? <Notice tone="warning" message={INEXACT} /> : null}
          {access?.timing === "askable" ? (
            <Button
              label="Allow exact alarms"
              variant="secondary"
              onPress={() => {
                void reminders.alarms.askExactTiming().then(checkAgain);
              }}
            />
          ) : null}
        </ReminderSwitch>
        <Text style={{ color: colors.inkMuted }}>
          Reminders are set on this phone. Logging out turns them off.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
