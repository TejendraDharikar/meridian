import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { CountUp } from "@/components/count-up";
import { formatMinutes } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import type { GymTrend } from "./types";
import { formatVolume } from "./units";
import { weekStreak } from "./week-streak";

function Figure({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  const colors = useColors();
  return (
    <View style={styles.figure}>
      <Text style={{ color: colors.inkMuted }}>{label}</Text>
      {children}
    </View>
  );
}

/** This week in the gym so far, and for how many weeks in a row. */
export function GymWeek({ trend }: Readonly<{ trend: GymTrend }>) {
  const colors = useColors();
  const thisWeek = trend.weeks.at(-1);
  if (!thisWeek) return null;
  const streak = weekStreak(trend.weeks);
  const value = [styles.value, { color: colors.ink }];
  return (
    <Card>
      <Text style={{ color: colors.inkMuted }}>
        {streak > 1 ? `This week · ${String(streak)} weeks in a row` : "This week so far"}
      </Text>
      <View style={styles.figures}>
        <Figure label="Workouts">
          <CountUp value={thisWeek.workouts} style={value} />
        </Figure>
        <Figure label="Time">
          <CountUp value={thisWeek.minutes} format={formatMinutes} style={value} />
        </Figure>
        <Figure label="Lifted">
          <CountUp value={thisWeek.volumeGrams} format={formatVolume} style={value} />
        </Figure>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.sm },
  figure: { gap: SPACING.xs },
  value: { fontSize: 20, fontWeight: "700" },
});
