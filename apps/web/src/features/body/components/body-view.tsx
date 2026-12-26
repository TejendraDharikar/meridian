"use client";

import { LoadError } from "@/components/ui/load-error";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { WAIST_NAME, WEIGHT_NAME } from "@/features/metrics/metric-presets";
import type { CalendarDate } from "@/lib/calendar-date";
import { convertLatest, findLog, useBodyMetrics } from "../api/use-body-metrics";
import { useBodyProfile } from "../api/use-body-profile";
import { buildBodyNumbers, goalKilograms } from "../body-numbers";
import { centimetersPer, kilogramsPer } from "../units";
import { MeasurementsSection } from "./measurements-section";
import { NumbersSection } from "./numbers-section";
import { ProfileCard } from "./profile-card";
import { WeightSection } from "./weight-section";

/** Gym's Body view: weight, what it means for this person, their details, and measurements. */
export function BodyView({ today }: Readonly<{ today: CalendarDate }>) {
  const profile = useBodyProfile();
  const metrics = useBodyMetrics(today);
  if (profile.isError || metrics.isError) {
    return (
      <LoadError
        onRetry={() => {
          void profile.refetch();
          metrics.refetch();
        }}
      >
        We could not load your body details.
      </LoadError>
    );
  }
  if (profile.isPending || metrics.isPending) {
    return <LinesSkeleton label="Loading your body details…" lines={6} />;
  }
  const weight = findLog(metrics.logs, WEIGHT_NAME);
  const numbers = buildBodyNumbers({
    profile: profile.data,
    weightKg: convertLatest(weight, kilogramsPer),
    waistCm: convertLatest(findLog(metrics.logs, WAIST_NAME), centimetersPer),
    today,
  });
  return (
    <>
      <WeightSection log={weight} goalKg={goalKilograms(profile.data)} today={today} />
      <NumbersSection numbers={numbers} />
      <ProfileCard profile={profile.data} today={today} />
      <MeasurementsSection logs={metrics.logs} today={today} />
    </>
  );
}
