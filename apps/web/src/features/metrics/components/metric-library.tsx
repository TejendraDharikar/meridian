"use client";

import { FormAlert } from "@/components/ui/form-alert";
import { getProblemMessage } from "@/lib/problem";
import { useCreateMetric } from "../api/use-metric-mutations";
import { describeGoal } from "../goals";
import { availablePresetGroups, type MetricPreset } from "../metric-presets";
import type { Metric } from "../types";

interface MetricLibraryProps {
  metrics: readonly Metric[];
  onAdded: (metric: Metric) => void;
}

/** Common things to track, each added with one tap. Ones already tracked are left out. */
export function MetricLibrary({ metrics, onAdded }: MetricLibraryProps) {
  const createMetric = useCreateMetric();
  const groups = availablePresetGroups(metrics);

  const add = ({ name, unit, goalMin, goalMax }: MetricPreset) => {
    createMetric.mutate({ body: { name, unit, goalMin, goalMax } }, { onSuccess: onAdded });
  };

  return (
    <section
      aria-labelledby="metric-library-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in"
    >
      <div>
        <h2 id="metric-library-heading" className="font-display text-xl font-bold">
          Track more of your life
        </h2>
        <p className="text-sm text-ink/75">
          {groups.length > 0
            ? "Tap to add. You can change the unit and goal later."
            : "You already track everything in the library."}
        </p>
      </div>
      {createMetric.isError ? (
        <FormAlert>
          {getProblemMessage(createMetric.error, "Could not add it. Please try again.")}
        </FormAlert>
      ) : null}
      {groups.map((group) => (
        <div key={group.name} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink/75">{group.name}</h3>
          <ul className="flex flex-wrap gap-2" aria-label={`${group.name} metrics`}>
            {group.presets.map((preset) => (
              <li key={preset.name}>
                <button
                  type="button"
                  disabled={createMetric.isPending}
                  onClick={() => {
                    add(preset);
                  }}
                  className="flex min-h-11 flex-col items-start rounded-2xl bg-background px-4 py-2 text-left ring-1 ring-ink/10 transition-[background-color,transform] duration-150 hover:bg-ink/5 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed"
                >
                  <span className="font-semibold">
                    <span aria-hidden="true">+ </span>
                    <span className="sr-only">Add</span> {preset.name}
                  </span>
                  <span className="text-xs text-ink/75">
                    {describeGoal(preset, preset.unit) ?? preset.unit}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
