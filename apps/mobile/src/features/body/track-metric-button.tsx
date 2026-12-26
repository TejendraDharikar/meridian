import { View } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import type { MetricPreset } from "@/features/metrics/metric-presets";
import { useCreateMetric } from "@/features/metrics/use-metrics";
import { requestErrorMessage } from "@/lib/problem";

const ADD_FAILED = "Could not add it. Please try again.";

interface TrackMetricButtonProps {
  preset: MetricPreset;
  label: string;
  variant?: "primary" | "secondary";
}

/** Starts tracking a ready-made metric, which then shows here and on the Metrics screen. */
export function TrackMetricButton({
  preset,
  label,
  variant = "primary",
}: Readonly<TrackMetricButtonProps>) {
  const createMetric = useCreateMetric();
  return (
    <View>
      <Button
        label={label}
        variant={variant}
        isPending={createMetric.isPending}
        pendingLabel="Adding…"
        onPress={() => {
          createMetric.mutate(preset);
        }}
      />
      {createMetric.isError ? (
        <Notice message={requestErrorMessage(createMetric.error, ADD_FAILED)} />
      ) : null}
    </View>
  );
}
