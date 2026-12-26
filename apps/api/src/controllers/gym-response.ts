import type { Schemas } from "../http/contract-types.js";
import type { ExerciseRecord } from "../repositories/exercise.repository.js";
import type { WorkoutTemplateRecord } from "../repositories/workout-template.repository.js";
import type { WorkoutRecord } from "../repositories/workout.repository.js";
import { totalVolumeGrams } from "../services/exercise-progress.js";

export function toExerciseResponse(exercise: ExerciseRecord): Schemas["Exercise"] {
  return {
    id: exercise.id,
    name: exercise.name,
    kind: exercise.kind,
    muscleGroup: exercise.muscleGroup,
    targetSets: exercise.targetSets,
    targetReps: exercise.targetReps,
    targetSeconds: exercise.targetSeconds,
    createdAt: exercise.createdAt.toISOString(),
    updatedAt: exercise.updatedAt.toISOString(),
  };
}

export function toWorkoutResponse(workout: WorkoutRecord): Schemas["Workout"] {
  return {
    id: workout.id,
    date: workout.date,
    name: workout.name,
    minutes: workout.minutes,
    notes: workout.notes,
    exercises: workout.exercises,
    volumeGrams: totalVolumeGrams(workout.exercises.flatMap(({ sets }) => sets)),
    createdAt: workout.createdAt.toISOString(),
    updatedAt: workout.updatedAt.toISOString(),
  };
}

export function toWorkoutTemplateResponse(
  template: WorkoutTemplateRecord,
): Schemas["WorkoutTemplate"] {
  return {
    id: template.id,
    name: template.name,
    exercises: template.exercises,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString(),
  };
}
