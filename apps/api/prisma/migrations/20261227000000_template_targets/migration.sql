-- Planned reps and time per set (ADR 0039). New nullable columns only, so the API running before
-- this deploy keeps working.
ALTER TABLE "WorkoutTemplateExercise" ADD COLUMN "targetReps" SMALLINT, ADD COLUMN "targetSeconds" INTEGER;

ALTER TABLE "WorkoutTemplateExercise" ADD CONSTRAINT "WorkoutTemplateExercise_targets_valid" CHECK (
  ("targetReps" IS NULL OR "targetReps" BETWEEN 1 AND 1000)
  AND ("targetSeconds" IS NULL OR "targetSeconds" BETWEEN 1 AND 86400)
);
