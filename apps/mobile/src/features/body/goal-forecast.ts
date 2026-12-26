// Copied from apps/web/src/features/body/goal-forecast.ts. Keep the two the same; share them on a third copy.

import { addDays, type CalendarDate, daysBetween } from "@/lib/dates";
import { aimFor } from "./calculations";

/** The recent past decides: an older change of pace says little about the coming weeks. */
const TREND_DAYS = 42;
const MIN_ENTRIES = 3;
/** Water moves weight by a kilogram from day to day, so a shorter span is noise. */
const MIN_SPAN_DAYS = 14;
const DAYS_PER_WEEK = 7;
/** Slower than this is standing still. */
const STEADY_KG_PER_WEEK = 0.05;
/** Beyond this a date would only pretend to know. */
const MAX_FORECAST_DAYS = 730;

export interface WeightPoint {
  date: CalendarDate;
  kilograms: number;
}

export type GoalForecast =
  | { kind: "AT_GOAL" }
  | { kind: "TOO_FEW" }
  | { kind: "STEADY" }
  | { kind: "WRONG_WAY"; kgPerWeek: number }
  | { kind: "FAR_AWAY"; kgPerWeek: number }
  | { kind: "ON_THE_WAY"; kgPerWeek: number; date: CalendarDate };

/** Least-squares line through the points: its slope per day, and its value on the last day. */
function fitLine(points: readonly WeightPoint[], lastDay: CalendarDate) {
  const days = points.map((point) => daysBetween(lastDay, point.date));
  const meanDay = days.reduce((sum, day) => sum + day, 0) / points.length;
  const meanKg = points.reduce((sum, point) => sum + point.kilograms, 0) / points.length;
  let covariance = 0;
  let variance = 0;
  points.forEach((point, index) => {
    const offset = (days[index] ?? 0) - meanDay;
    covariance += offset * (point.kilograms - meanKg);
    variance += offset ** 2;
  });
  const kgPerDay = covariance / variance;
  return { kgPerDay, lastKg: meanKg - kgPerDay * meanDay };
}

/**
 * When the goal is reached if the recent trend goes on. Uses a line through all recent values, so
 * one heavy or light morning does not move the date much. `points` are sorted oldest first.
 */
export function forecastGoal(
  points: readonly WeightPoint[],
  goalKg: number,
  today: CalendarDate,
): GoalForecast {
  const recent = points.filter((point) => daysBetween(point.date, today) <= TREND_DAYS);
  const first = recent[0];
  const last = recent.at(-1);
  if (last && aimFor(last.kilograms, goalKg) === "KEEP") return { kind: "AT_GOAL" };
  if (!first || !last || recent.length < MIN_ENTRIES) return { kind: "TOO_FEW" };
  if (daysBetween(first.date, last.date) < MIN_SPAN_DAYS) return { kind: "TOO_FEW" };

  const { kgPerDay, lastKg } = fitLine(recent, last.date);
  const kgPerWeek = kgPerDay * DAYS_PER_WEEK;
  if (Math.abs(kgPerWeek) < STEADY_KG_PER_WEEK) return { kind: "STEADY" };
  if (Math.sign(goalKg - last.kilograms) !== Math.sign(kgPerDay)) {
    return { kind: "WRONG_WAY", kgPerWeek };
  }
  const date = addDays(last.date, Math.max(0, Math.ceil((goalKg - lastKg) / kgPerDay)));
  // The line can reach the goal a little before the scale does; a date already gone helps nobody.
  const upcoming = date > today ? date : addDays(today, 1);
  return daysBetween(today, upcoming) > MAX_FORECAST_DAYS
    ? { kind: "FAR_AWAY", kgPerWeek }
    : { kind: "ON_THE_WAY", kgPerWeek, date: upcoming };
}
