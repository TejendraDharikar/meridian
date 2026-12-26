import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { Card } from "@/components/card";
import { useColors } from "@/lib/theme";

interface InsightCardProps {
  title: string;
  /** The big number. */
  value: ReactNode;
  comparison: string | null;
  /** The chart. */
  children: ReactNode;
}

/** One number for the period, how it compares, and its bars. */
export function InsightCard({ title, value, comparison, children }: Readonly<InsightCardProps>) {
  const colors = useColors();
  return (
    <Card>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.inkMuted }]}>
        {title}
      </Text>
      {value}
      {comparison ? <Text style={{ color: colors.inkMuted }}>{comparison}</Text> : null}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({ title: { fontSize: 15, fontWeight: "600" } });
