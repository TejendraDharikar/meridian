import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { requestErrorMessage } from "@/lib/problem";
import { MIN_TOUCH_SIZE, RADIUS, SPACING, useColors } from "@/lib/theme";
import { describeGoal } from "./goals";
import { MetricForm } from "./metric-form";
import { availablePresetGroups, type MetricPreset } from "./metric-presets";
import type { Metric } from "./types";
import { useCreateMetric } from "./use-metrics";

const ADD_FAILED = "Could not add the metric. Please try again.";

function PresetButton({
  preset,
  isDisabled,
  onPress,
}: Readonly<{ preset: MetricPreset; isDisabled: boolean; onPress: () => void }>) {
  const colors = useColors();
  const detail = describeGoal(preset, preset.unit) ?? preset.unit;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Add ${preset.name}, ${detail}`}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.preset,
        { borderColor: colors.border, backgroundColor: colors.background },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.name, { color: colors.ink }]}>+ {preset.name}</Text>
      <Text style={[styles.detail, { color: colors.inkMuted }]}>{detail}</Text>
    </Pressable>
  );
}

interface AddMetricProps {
  metrics: readonly Metric[];
  /** Called after each one added; the library stays open, so several can be added in a row. */
  onAdded: () => void;
}

/** Common things to track, each added with one tap, or a metric of the user's own. */
export function AddMetric({ metrics, onAdded }: Readonly<AddMetricProps>) {
  const colors = useColors();
  const createMetric = useCreateMetric();
  const [isMakingOwn, setIsMakingOwn] = useState(false);
  const groups = availablePresetGroups(metrics);
  const setMakingOwn = (isOpen: boolean) => {
    // An error from the library does not belong in the form, or the other way round.
    createMetric.reset();
    setIsMakingOwn(isOpen);
  };

  if (isMakingOwn) {
    return (
      <MetricForm
        save={createMetric}
        onSubmit={(details) => {
          createMetric.mutate(details, {
            onSuccess: () => {
              setIsMakingOwn(false);
              onAdded();
            },
          });
        }}
        onCancel={() => {
          setMakingOwn(false);
        }}
      />
    );
  }
  return (
    <Card>
      <Heading>Track more of your life</Heading>
      <Text style={{ color: colors.inkMuted }}>
        {groups.length > 0
          ? "Tap to add. You can change the unit and goal later."
          : "You already track everything in the library."}
      </Text>
      {createMetric.isError ? (
        <Notice message={requestErrorMessage(createMetric.error, ADD_FAILED)} />
      ) : null}
      {groups.map((group) => (
        <View key={group.name} style={styles.group}>
          <Text style={[styles.groupName, { color: colors.inkMuted }]}>{group.name}</Text>
          <View style={styles.presets}>
            {group.presets.map((preset) => (
              <PresetButton
                key={preset.name}
                preset={preset}
                isDisabled={createMetric.isPending}
                onPress={() => {
                  createMetric.mutate(preset, { onSuccess: onAdded });
                }}
              />
            ))}
          </View>
        </View>
      ))}
      <Button
        label="Make your own"
        variant="secondary"
        onPress={() => {
          setMakingOwn(true);
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  groupName: { fontSize: 15, fontWeight: "600" },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
  preset: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS,
    borderWidth: 1,
  },
  pressed: { opacity: 0.6 },
  name: { fontSize: 15, fontWeight: "600" },
  detail: { fontSize: 13 },
});
