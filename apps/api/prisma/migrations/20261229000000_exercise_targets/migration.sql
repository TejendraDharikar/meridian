-- What is usually done for an exercise (ADR 0041). New nullable columns only, so the API running
-- before this deploy keeps working.
ALTER TABLE "Exercise"
  ADD COLUMN "targetSets" SMALLINT,
  ADD COLUMN "targetReps" SMALLINT,
  ADD COLUMN "targetSeconds" INTEGER;

ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_targets_valid" CHECK (
  ("targetSets" IS NULL OR "targetSets" BETWEEN 1 AND 50)
  AND ("targetReps" IS NULL OR "targetReps" BETWEEN 1 AND 1000)
  AND ("targetSeconds" IS NULL OR "targetSeconds" BETWEEN 1 AND 86400)
  AND ("kind" <> 'CARDIO' OR "targetReps" IS NULL)
);
