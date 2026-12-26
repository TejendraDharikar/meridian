// Copied from apps/web/src/features/body/components/weight-section.tsx. Keep the two the same;
// share them on a third copy.

import { type CalendarDate, formatDayMonth } from "@/lib/dates";
import type { GoalForecast } from "./goal-forecast";

/** Slower than this would round to "0.0 kg", which reads as standing still. */
const SLOWEST_SHOWN_KG = 0.1;

function describePace(kgPerWeek: number): string {
  const amount = Math.abs(kgPerWeek);
  const text = amount < SLOWEST_SHOWN_KG ? "under 0.1" : amount.toFixed(1);
  return `${text} kg a week ${kgPerWeek < 0 ? "down" : "up"}`;
}

/** When the goal weight comes within reach, in a sentence or two. */
export function describeForecast(
  forecast: GoalForecast,
  goalKg: number,
  today: CalendarDate,
): string {
  const goal = `${String(goalKg)} kg`;
  switch (forecast.kind) {
    case "AT_GOAL":
      return `You are at your goal of ${goal}. Well done!`;
    case "TOO_FEW":
      return `Log your weight at least three times over two weeks to see when you could reach ${goal}.`;
    case "STEADY":
      return `Your weight is steady, so there is no date for ${goal} yet.`;
    case "WRONG_WAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}, away from your goal of ${goal}.`;
    case "FAR_AWAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}. At that pace ${goal} is more than two years away.`;
    case "ON_THE_WAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}. If it goes on, you reach ${goal} around ${formatDayMonth(forecast.date, today.slice(0, 4))}.`;
  }
}
