"use client";

import type { ReactNode } from "react";
import { BarChart } from "@/components/ui/bar-chart";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { weekBars } from "../progress-charts";
import type { GymTrend } from "../types";
import { formatVolume, GRAMS_PER_KILOGRAM, MUSCLE_GROUP_LABELS } from "../units";

const FULL_PERCENT = 100;
const ROW_STAGGER_MS = 60;

function workoutCount(count: number): string {
  return `${String(count)} ${count === 1 ? "workout" : "workouts"}`;
}

function ChartCard({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div className="flex flex-col gap-2 rounded-3xl bg-surface p-5 shadow-sm">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {children}
    </div>
  );
}

/** Sets per muscle group as horizontal bars, most trained first, each labelled with its count. */
function MuscleGroupBars({ groups }: Readonly<{ groups: GymTrend["muscleGroups"] }>) {
  const hasDrawn = useHasDrawn();
  const most = groups[0]?.sets ?? 1;
  return (
    <ul className="flex flex-col gap-3">
      {groups.map(({ muscleGroup, sets }, index) => (
        <li key={muscleGroup} className="flex flex-col gap-1">
          <div className="flex justify-between text-sm">
            <span className="font-semibold">{MUSCLE_GROUP_LABELS[muscleGroup]}</span>
            <span className="tabular-nums text-ink/75">
              {sets} {sets === 1 ? "set" : "sets"}
            </span>
          </div>
          <div aria-hidden="true" className="h-3 overflow-hidden rounded-full bg-ink/5">
            <div
              className="h-full rounded-full bg-chart-income transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{
                width: hasDrawn ? `${String((sets / most) * FULL_PERCENT)}%` : "0%",
                transitionDelay: `${String(index * ROW_STAGGER_MS)}ms`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Volume and workouts per week, and which muscles got the sets. */
export function TrainingTrend({ trend }: Readonly<{ trend: GymTrend }>) {
  if (trend.weeks.every((week) => week.workouts === 0)) {
    return (
      <p className="rounded-3xl bg-surface p-6 text-center shadow-sm">
        No workouts in these weeks yet.
      </p>
    );
  }
  return (
    <>
      <ChartCard title="Weight lifted">
        <BarChart
          title="Weight lifted per week"
          bars={weekBars(trend.weeks, (week) => week.volumeGrams)}
          formatValue={formatVolume}
          tickUnit={GRAMS_PER_KILOGRAM}
        />
      </ChartCard>
      <ChartCard title="Workouts">
        <BarChart
          title="Workouts per week"
          bars={weekBars(trend.weeks, (week) => week.workouts)}
          formatValue={workoutCount}
          formatTick={String}
        />
      </ChartCard>
      <ChartCard title="Sets per muscle group">
        <MuscleGroupBars groups={trend.muscleGroups} />
      </ChartCard>
    </>
  );
}
