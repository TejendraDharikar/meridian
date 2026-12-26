// Copied from apps/web/src/features/gym/units.ts. Keep the two the same; share them on a third copy.

import { formatMinutes } from "@/lib/dates";
import type { ExerciseKind, MuscleGroup, TemplateExercise, WorkoutSet } from "./types";

export const GRAMS_PER_KILOGRAM = 1000;
export const METERS_PER_KILOMETER = 1000;
export const SECONDS_PER_MINUTE = 60;
const DISPLAY_LOCALE = "en-GB";
// Mirror WorkoutSet in openapi.yaml; the API enforces them too.
const MAX_REPS = 1000;
export const MAX_SETS_PER_EXERCISE = 50;
const MAX_WEIGHT_GRAMS = 1_000_000;
const MAX_DURATION_SECONDS = 86_400;
const MAX_DISTANCE_METERS = 1_000_000;

const numberFormat = new Intl.NumberFormat(DISPLAY_LOCALE, { maximumFractionDigits: 2 });
const wholeFormat = new Intl.NumberFormat(DISPLAY_LOCALE, { maximumFractionDigits: 0 });

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  CHEST: "Chest",
  BACK: "Back",
  SHOULDERS: "Shoulders",
  ARMS: "Arms",
  LEGS: "Legs",
  CORE: "Core",
  FULL_BODY: "Full body",
};

export const EXERCISE_KIND_LABELS: Record<ExerciseKind, string> = {
  STRENGTH: "Weights",
  BODYWEIGHT: "Bodyweight",
  CARDIO: "Cardio",
};

/** 72500 → "72.5 kg". */
export function formatWeight(grams: number): string {
  return `${numberFormat.format(grams / GRAMS_PER_KILOGRAM)} kg`;
}

/** Totals, where fractions of a kilogram are noise: 12345600 → "12,346 kg". */
export function formatVolume(grams: number): string {
  return `${wholeFormat.format(grams / GRAMS_PER_KILOGRAM)} kg`;
}

export function formatDistance(meters: number): string {
  return `${numberFormat.format(meters / METERS_PER_KILOMETER)} km`;
}

/** Whole minutes read as "1h 5m"; anything else keeps its fraction, "7.5m". */
export function formatSeconds(seconds: number): string {
  const minutes = seconds / SECONDS_PER_MINUTE;
  return Number.isInteger(minutes) ? formatMinutes(minutes) : `${numberFormat.format(minutes)}m`;
}

/** 75 → "1:15", as on a stopwatch. */
export function formatClock(seconds: number): string {
  const rest = String(seconds % SECONDS_PER_MINUTE).padStart(2, "0");
  return `${String(Math.floor(seconds / SECONDS_PER_MINUTE))}:${rest}`;
}

/** One set in a few characters: "8 × 60 kg", "12 reps · 0:45", "12 × +5 kg" or "20m · 4 km". */
export function formatSet(set: WorkoutSet, kind: ExerciseKind): string {
  const work = formatWork(set, kind);
  return kind === "CARDIO" || set.durationSeconds === null
    ? work
    : `${work} · ${formatClock(set.durationSeconds)}`;
}

function formatWork(set: WorkoutSet, kind: ExerciseKind): string {
  if (kind === "CARDIO") {
    const time = formatSeconds(set.durationSeconds ?? 0);
    return set.distanceMeters === null ? time : `${time} · ${formatDistance(set.distanceMeters)}`;
  }
  const reps = String(set.reps ?? 0);
  if (kind === "BODYWEIGHT") {
    return set.weightGrams ? `${reps} × +${formatWeight(set.weightGrams)}` : `${reps} reps`;
  }
  return `${reps} × ${formatWeight(set.weightGrams ?? 0)}`;
}

/** A planned exercise in a few characters: "3 × 10 · 0:45", "3 × 0:45" or, unplanned, "3 sets". */
export function formatPlan(
  { setCount, targetReps, targetSeconds }: Omit<TemplateExercise, "exerciseId">,
  kind: ExerciseKind,
): string {
  const time = targetSeconds
    ? (kind === "CARDIO" ? formatSeconds : formatClock)(targetSeconds)
    : "";
  const perSet = [targetReps ? String(targetReps) : "", time].filter((part) => part !== "");
  if (perSet.length === 0) return setCount === 1 ? "1 set" : `${String(setCount)} sets`;
  return `${String(setCount)} × ${perSet.join(" · ")}`;
}

/** True when more than the number of sets was planned. */
export function hasPlan({
  targetReps,
  targetSeconds,
}: Pick<TemplateExercise, "targetReps" | "targetSeconds">): boolean {
  return Boolean(targetReps) || Boolean(targetSeconds);
}

/** What someone typed as a whole number of small units, or null when it is out of range. */
function parseScaled(text: string, scale: number, min: number, max: number): number | null {
  // Some phone keyboards offer only a comma as the decimal separator.
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return null;
  const value = Math.round(Number(trimmed) * scale);
  return Number.isFinite(value) && value >= min && value <= max ? value : null;
}

export function parseReps(text: string): number | null {
  return /^\s*\d+\s*$/.test(text) ? parseScaled(text, 1, 1, MAX_REPS) : null;
}

export function parseKilograms(text: string): number | null {
  return parseScaled(text, GRAMS_PER_KILOGRAM, 0, MAX_WEIGHT_GRAMS);
}

export function parseMinutes(text: string): number | null {
  return parseScaled(text, SECONDS_PER_MINUTE, 1, MAX_DURATION_SECONDS);
}

export function parseKilometers(text: string): number | null {
  return parseScaled(text, METERS_PER_KILOMETER, 1, MAX_DISTANCE_METERS);
}

/** Seconds from "45" or "1:30", or null when it is neither. */
export function parseClock(text: string): number | null {
  const [, minutes = "0", seconds = ""] =
    /^\s*(?:(\d+):(?=[0-5]\d\s*$))?(\d+)\s*$/.exec(text) ?? [];
  if (seconds === "") return null;
  const total = Number(minutes) * SECONDS_PER_MINUTE + Number(seconds);
  return total >= 1 && total <= MAX_DURATION_SECONDS ? total : null;
}

function toInputText(value: number | null, scale: number): string {
  return value === null ? "" : String(value / scale);
}

export interface SetFields {
  /** Reps, or minutes for cardio. */
  amount: string;
  /** Kilograms, or kilometers for cardio. */
  load: string;
}

/** A saved set as the text its two fields would hold. */
export function toSetFields(set: WorkoutSet, kind: ExerciseKind): SetFields {
  if (kind === "CARDIO") {
    return {
      amount: toInputText(set.durationSeconds, SECONDS_PER_MINUTE),
      load: toInputText(set.distanceMeters, METERS_PER_KILOMETER),
    };
  }
  return {
    amount: toInputText(set.reps, 1),
    load: toInputText(set.weightGrams, GRAMS_PER_KILOGRAM),
  };
}

/** How long a saved set took, as its time field would hold it. Cardio has it in minutes instead. */
export function toSetTime(set: WorkoutSet, kind: ExerciseKind): string {
  return kind === "CARDIO" || set.durationSeconds === null ? "" : formatClock(set.durationSeconds);
}

/** The typed fields as a set, or null when they are not valid for the exercise's kind. */
export function parseSetFields(
  { amount, load, time = "" }: SetFields & { time?: string },
  kind: ExerciseKind,
): WorkoutSet | null {
  const isCardio = kind === "CARDIO";
  const parsedAmount = isCardio ? parseMinutes(amount) : parseReps(amount);
  const parsedLoad = isCardio ? parseKilometers(load) : parseKilograms(load);
  // Only weights need the second field; an optional one may be blank but not wrong.
  const isLoadMissing = load.trim() === "" ? kind === "STRENGTH" : parsedLoad === null;
  const seconds = isCardio ? parsedAmount : parseClock(time);
  const isTimeWrong = time.trim() !== "" && seconds === null;
  if (parsedAmount === null || isLoadMissing || isTimeWrong) return null;
  return {
    reps: isCardio ? null : parsedAmount,
    weightGrams: isCardio ? null : parsedLoad,
    durationSeconds: seconds,
    distanceMeters: isCardio ? parsedLoad : null,
  };
}

interface SetFieldLabels {
  amount: string;
  load: string;
}

export function setFieldLabels(kind: ExerciseKind): SetFieldLabels {
  if (kind === "CARDIO") return { amount: "Minutes", load: "Km" };
  return { amount: "Reps", load: kind === "BODYWEIGHT" ? "+ kg" : "kg" };
}
