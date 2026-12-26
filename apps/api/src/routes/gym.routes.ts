import { Router } from "express";
import type { ExerciseController } from "../controllers/exercise.controller.js";
import type { WorkoutTemplateController } from "../controllers/workout-template.controller.js";
import type { WorkoutController } from "../controllers/workout.controller.js";

export interface GymControllers {
  exercises: ExerciseController;
  workouts: WorkoutController;
  templates: WorkoutTemplateController;
}

export function createGymRouter({ exercises, workouts, templates }: GymControllers): Router {
  const router = Router();
  router.get("/v1/exercises", exercises.list);
  router.post("/v1/exercises", exercises.create);
  router.patch("/v1/exercises/:exerciseId", exercises.update);
  router.delete("/v1/exercises/:exerciseId", exercises.remove);
  router.get("/v1/exercises/:exerciseId/progress", exercises.progress);

  router.get("/v1/workouts", workouts.list);
  router.post("/v1/workouts", workouts.create);
  router.put("/v1/workouts/:workoutId", workouts.replace);
  router.delete("/v1/workouts/:workoutId", workouts.remove);
  router.get("/v1/gym/trend", workouts.trend);

  router.get("/v1/workout-templates", templates.list);
  router.post("/v1/workout-templates", templates.create);
  router.put("/v1/workout-templates/:workoutTemplateId", templates.replace);
  router.delete("/v1/workout-templates/:workoutTemplateId", templates.remove);
  return router;
}
