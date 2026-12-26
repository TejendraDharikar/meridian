import { Text } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { isDueOn } from "@/features/metrics/log-cadence";
import { LogDay } from "@/features/metrics/log-day";
import type { CalendarDate } from "@/lib/dates";
import { useColors } from "@/lib/theme";
import { useWeightLog } from "./use-body-metrics";

/** Asks for the weight on Today, only for someone who tracks it and a week after the last one. */
export function WeighInCard({ today }: Readonly<{ today: CalendarDate }>) {
  const colors = useColors();
  const log = useWeightLog(today);
  if (!log || !isDueOn(log, today)) return null;
  return (
    <Card>
      <Heading size="card">Time to weigh in</Heading>
      <Text style={{ color: colors.inkMuted }}>Once a week is enough to see your trend.</Text>
      <LogDay metric={log.metric} day={today} today={today} />
    </Card>
  );
}
