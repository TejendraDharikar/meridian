import { StyleSheet, Text, View } from "react-native";
import { Notice } from "@/components/notice";
import { WAIST_NAME, WEIGHT_NAME } from "@/features/metrics/metric-presets";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { buildBodyNumbers, goalKilograms } from "./body-numbers";
import { MeasurementsSection } from "./measurements-section";
import { NumbersSection } from "./numbers-section";
import { ProfileCard } from "./profile-card";
import { centimetersPer, kilogramsPer } from "./units";
import { convertLatest, findLog, useBodyMetrics } from "./use-body-metrics";
import { useBodyProfile } from "./use-body-profile";
import { WeightSection } from "./weight-section";

const LOAD_FAILED = "Could not load your body details. Pull down to try again.";

/** Gym's Body view: weight, what it means for this person, their details, and measurements. */
export function BodyView({ today }: Readonly<{ today: CalendarDate }>) {
  const colors = useColors();
  const { data: profile, error } = useBodyProfile();
  const metrics = useBodyMetrics(today);
  const hasLoadError = error !== null || metrics.hasLoadError;
  const failure = hasLoadError ? (
    <Notice message={requestErrorMessage(error ?? metrics.error, LOAD_FAILED)} />
  ) : null;
  // Without every value a tracked metric would look untracked, and offer to be added again.
  if (!profile || !metrics.isLoaded) {
    return failure ?? <Text style={{ color: colors.inkMuted }}>Loading…</Text>;
  }
  const weight = findLog(metrics.logs, WEIGHT_NAME);
  const numbers = buildBodyNumbers({
    profile,
    weightKg: convertLatest(weight, kilogramsPer),
    waistCm: convertLatest(findLog(metrics.logs, WAIST_NAME), centimetersPer),
    today,
  });
  return (
    <View style={styles.view}>
      {failure}
      <WeightSection log={weight} goalKg={goalKilograms(profile)} today={today} />
      <NumbersSection numbers={numbers} />
      <ProfileCard profile={profile} today={today} />
      <MeasurementsSection logs={metrics.logs} today={today} />
    </View>
  );
}

const styles = StyleSheet.create({ view: { gap: SPACING.md } });
