"use client";

import type { ReactNode } from "react";
import { BarChart } from "@/components/ui/bar-chart";
import { RingChart } from "@/components/ui/ring-chart";
import { muscleGroupSlices } from "../muscle-slices";
import { weekBars } from "../progress-charts";
import type { GymTrend } from "../types";
import { formatVolume, GRAMS_PER_KILOGRAM } from "../units";

function workoutCount(count: number): string {
  return `${String(count)} ${count === 1 ? "workout" : "workouts"}`;
}

function setCount(count: number): string {
  return `${String(count)} ${count === 1 ? "set" : "sets"}`;
}

function ChartCard({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div className="flex flex-col gap-2 rounded-3xl bg-surface p-5 shadow-sm">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {children}
    </div>
  );
}

/** Volume, workouts and sets per week, and which muscles got the sets. */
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
      <ChartCard title="Sets">
        <BarChart
          title="Sets per week"
          bars={weekBars(trend.weeks, (week) => week.sets)}
          formatValue={setCount}
          formatTick={String}
        />
      </ChartCard>
      <ChartCard title="Sets per muscle group">
        <RingChart
          title="Sets per muscle group"
          slices={muscleGroupSlices(trend.muscleGroups)}
          formatValue={setCount}
          formatTotal={String}
          totalLabel="sets"
        />
      </ChartCard>
    </>
  );
}
