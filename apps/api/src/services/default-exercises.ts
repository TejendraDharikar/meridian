import type { NewExercise } from "../repositories/exercise.repository.js";

/** Given to every new account, so a first workout needs no setup. The gym migration has a copy. */
export const DEFAULT_EXERCISES: readonly NewExercise[] = [
  { name: "Bench press", kind: "STRENGTH", muscleGroup: "CHEST" },
  { name: "Incline dumbbell press", kind: "STRENGTH", muscleGroup: "CHEST" },
  { name: "Push-up", kind: "BODYWEIGHT", muscleGroup: "CHEST" },
  { name: "Deadlift", kind: "STRENGTH", muscleGroup: "BACK" },
  { name: "Barbell row", kind: "STRENGTH", muscleGroup: "BACK" },
  { name: "Lat pulldown", kind: "STRENGTH", muscleGroup: "BACK" },
  { name: "Pull-up", kind: "BODYWEIGHT", muscleGroup: "BACK" },
  { name: "Overhead press", kind: "STRENGTH", muscleGroup: "SHOULDERS" },
  { name: "Lateral raise", kind: "STRENGTH", muscleGroup: "SHOULDERS" },
  { name: "Biceps curl", kind: "STRENGTH", muscleGroup: "ARMS" },
  { name: "Triceps pushdown", kind: "STRENGTH", muscleGroup: "ARMS" },
  { name: "Squat", kind: "STRENGTH", muscleGroup: "LEGS" },
  { name: "Leg press", kind: "STRENGTH", muscleGroup: "LEGS" },
  { name: "Romanian deadlift", kind: "STRENGTH", muscleGroup: "LEGS" },
  { name: "Calf raise", kind: "STRENGTH", muscleGroup: "LEGS" },
  { name: "Sit-up", kind: "BODYWEIGHT", muscleGroup: "CORE" },
  { name: "Hanging leg raise", kind: "BODYWEIGHT", muscleGroup: "CORE" },
  { name: "Running", kind: "CARDIO", muscleGroup: "LEGS" },
  { name: "Cycling", kind: "CARDIO", muscleGroup: "LEGS" },
  { name: "Rowing machine", kind: "CARDIO", muscleGroup: "FULL_BODY" },
];
