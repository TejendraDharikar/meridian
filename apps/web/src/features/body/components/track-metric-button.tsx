"use client";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { useCreateMetric } from "@/features/metrics/api/use-metric-mutations";
import type { MetricPreset } from "@/features/metrics/metric-presets";
import { getProblemMessage } from "@/lib/problem";

interface TrackMetricButtonProps {
  preset: MetricPreset;
  children: string;
  variant?: "primary" | "secondary";
}

/** Starts tracking a ready-made metric, which then shows here and on the Metrics screen. */
export function TrackMetricButton({ preset, children, variant }: TrackMetricButtonProps) {
  const createMetric = useCreateMetric();
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        {...(variant ? { variant } : {})}
        isPending={createMetric.isPending}
        pendingLabel="Adding…"
        onClick={() => {
          createMetric.mutate({ body: preset });
        }}
      >
        {children}
      </Button>
      {createMetric.isError ? (
        <FormAlert>
          {getProblemMessage(createMetric.error, "Could not add it. Please try again.")}
        </FormAlert>
      ) : null}
    </div>
  );
}
