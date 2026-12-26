import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Celebration } from "@/components/celebration";
import { Heading } from "@/components/heading";
import { TextButton } from "@/components/text-button";
import { RADIUS, SPACING, useColors } from "@/lib/theme";
import type { NewRecord } from "./records";

interface SavedSummaryProps {
  records: readonly NewRecord[];
  onClose: () => void;
}

/** Shown after a workout is finished, with confetti when it beat a record. */
export function SavedSummary({ records, onClose }: Readonly<SavedSummaryProps>) {
  const colors = useColors();
  const hasRecords = records.length > 0;
  return (
    <View accessibilityLiveRegion="polite">
      <Card isHighlighted>
        <Heading>{hasRecords ? "New records!" : "Workout done. Well done!"}</Heading>
        {records.map(({ exerciseName, value }) => (
          <Text
            key={exerciseName}
            style={[
              styles.record,
              { backgroundColor: colors.highlight, color: colors.onHighlight },
            ]}
          >
            {exerciseName}: {value}
          </Text>
        ))}
        <View style={styles.actions}>
          <TextButton label="Close" onPress={onClose} />
        </View>
      </Card>
      {hasRecords ? <Celebration /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  record: {
    alignSelf: "flex-start",
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS,
    overflow: "hidden",
    fontSize: 16,
    fontWeight: "700",
  },
  actions: { flexDirection: "row" },
});
