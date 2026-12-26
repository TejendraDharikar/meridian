import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { type CalendarDate, formatFullDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { ACTIVITY_LABELS, SEX_LABELS } from "./labels";
import { ProfileForm } from "./profile-form";
import { toFormValues } from "./profile-form-schema";
import type { BodyProfile } from "./types";

const NOT_SET = "Not set";

function isEmpty(profile: BodyProfile): boolean {
  return Object.values(profile).every((value) => value === null);
}

function details(profile: BodyProfile): [string, string][] {
  const { height, goalWeight } = toFormValues(profile);
  return [
    ["Height", height === "" ? NOT_SET : `${height} cm`],
    ["Birth date", profile.birthDate ? formatFullDate(profile.birthDate) : NOT_SET],
    ["Sex", profile.sex ? SEX_LABELS[profile.sex] : NOT_SET],
    ["Activity", profile.activityLevel ? ACTIVITY_LABELS[profile.activityLevel] : NOT_SET],
    ["Goal weight", goalWeight === "" ? "Keep my weight" : `${goalWeight} kg`],
  ];
}

/** Height, birth date and the like. Opens as a form until something is filled in. */
export function ProfileCard({
  profile,
  today,
}: Readonly<{ profile: BodyProfile; today: CalendarDate }>) {
  const colors = useColors();
  const [isEditing, setIsEditing] = useState(false);
  const close = () => {
    setIsEditing(false);
  };
  if (isEditing || isEmpty(profile)) {
    return (
      <Card>
        <Heading>Your details</Heading>
        <Text style={{ color: colors.inkMuted }}>
          All optional, and only you see them. Each one lets Meridian work out more.
        </Text>
        <ProfileForm
          profile={profile}
          today={today}
          onSaved={close}
          onCancel={isEditing ? close : undefined}
        />
      </Card>
    );
  }
  return (
    <Card>
      <Heading>Your details</Heading>
      {details(profile).map(([label, value]) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={styles.detail}
        >
          <Text style={{ color: colors.inkMuted }}>{label}</Text>
          <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
        </View>
      ))}
      <Button
        label="Edit details"
        variant="secondary"
        onPress={() => {
          setIsEditing(true);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  detail: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.md },
  // The activity level is long, so it wraps beside its label.
  value: { flexShrink: 1, fontWeight: "600", textAlign: "right" },
});
