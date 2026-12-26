import { useEffect } from "react";
import { StyleSheet, Text, Vibration, View } from "react-native";
import { ChoiceGroup } from "@/components/choice-group";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";
import { useNow } from "@/lib/use-now";
import type { ChangeDraft } from "./use-workout-draft";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const VIBRATION_MS = 400;
/** A rest that ended while the app was away is old news, so it does not vibrate. */
const VIBRATE_WITHIN_MS = 3000;

const REST_CHOICES = [
  { value: "60", label: "1:00" },
  { value: "90", label: "1:30" },
  { value: "120", label: "2:00" },
  { value: "180", label: "3:00" },
] as const;

/** 75 → "1:15". */
function formatClock(seconds: number): string {
  const rest = String(seconds % SECONDS_PER_MINUTE).padStart(2, "0");
  return `${String(Math.floor(seconds / SECONDS_PER_MINUTE))}:${rest}`;
}

/** How long to rest after each ticked set. */
export function RestChoice({
  restSeconds,
  onChange,
}: Readonly<{ restSeconds: number; onChange: ChangeDraft }>) {
  return (
    <ChoiceGroup
      label="Rest between sets"
      choices={REST_CHOICES}
      value={String(restSeconds)}
      onChange={(value) => {
        onChange((draft) => ({ ...draft, restSeconds: Number(value) }));
      }}
    />
  );
}

interface RestBarProps {
  endsAt: number;
  seconds: number;
  onClose: () => void;
}

/**
 * The countdown at the bottom of the screen while resting. It is worked out from the finish time,
 * so it stays right after the phone sleeps, and vibrates when the rest is over.
 */
export function RestBar({ endsAt, seconds, onClose }: Readonly<RestBarProps>) {
  const colors = useColors();
  const secondsLeft = Math.max(0, Math.ceil((endsAt - useNow()) / MS_PER_SECOND));
  const isOver = secondsLeft === 0;

  useEffect(() => {
    if (isOver && Date.now() - endsAt < VIBRATE_WITHIN_MS) Vibration.vibrate(VIBRATION_MS);
  }, [isOver, endsAt]);

  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <View style={styles.time}>
        {/* Announced once, when the rest is over; not every second. */}
        <Text
          accessibilityRole="timer"
          accessibilityLiveRegion={isOver ? "polite" : "none"}
          style={[styles.text, { color: colors.ink }]}
        >
          {isOver ? "Rest over. Next set!" : `Rest ${formatClock(secondsLeft)}`}
        </Text>
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.left,
              {
                backgroundColor: colors.highlight,
                width: `${Math.min(1, secondsLeft / seconds) * 100}%`,
              },
            ]}
          />
        </View>
      </View>
      <TextButton label={isOver ? "Close" : "Skip rest"} onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
  },
  time: { flex: 1, gap: SPACING.xs },
  text: { fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  left: { height: "100%" },
});
