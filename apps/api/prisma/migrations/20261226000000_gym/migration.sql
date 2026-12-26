-- Gym (ADR 0030): new tables only, so the API running before this deploy keeps working.
-- CreateEnum
CREATE TYPE "ExerciseKind" AS ENUM ('STRENGTH', 'BODYWEIGHT', 'CARDIO');

-- CreateEnum
CREATE TYPE "MuscleGroup" AS ENUM ('CHEST', 'BACK', 'SHOULDERS', 'ARMS', 'LEGS', 'CORE', 'FULL_BODY');

-- CreateTable
CREATE TABLE "Exercise" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "name" CITEXT NOT NULL,
    "kind" "ExerciseKind" NOT NULL,
    "muscleGroup" "MuscleGroup" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Workout" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "date" DATE NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "minutes" SMALLINT NOT NULL DEFAULT 0,
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Workout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutSet" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "workoutId" CHAR(36) NOT NULL,
    "exerciseId" CHAR(36) NOT NULL,
    "position" SMALLINT NOT NULL,
    "reps" SMALLINT,
    "weightGrams" INTEGER,
    "durationSeconds" INTEGER,
    "distanceMeters" INTEGER,

    CONSTRAINT "WorkoutSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutTemplate" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "name" CITEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkoutTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutTemplateExercise" (
    "templateId" CHAR(36) NOT NULL,
    "exerciseId" CHAR(36) NOT NULL,
    "position" SMALLINT NOT NULL,
    "setCount" SMALLINT NOT NULL,

    CONSTRAINT "WorkoutTemplateExercise_pkey" PRIMARY KEY ("templateId","exerciseId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_userId_name_key" ON "Exercise"("userId", "name");

-- CreateIndex
CREATE INDEX "Workout_userId_date_id_idx" ON "Workout"("userId", "date", "id");

-- CreateIndex
CREATE INDEX "WorkoutSet_userId_exerciseId_idx" ON "WorkoutSet"("userId", "exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutSet_workoutId_position_key" ON "WorkoutSet"("workoutId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutTemplate_userId_name_key" ON "WorkoutTemplate"("userId", "name");

-- CreateIndex
CREATE INDEX "WorkoutTemplateExercise_exerciseId_idx" ON "WorkoutTemplateExercise"("exerciseId");

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Workout" ADD CONSTRAINT "Workout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSet" ADD CONSTRAINT "WorkoutSet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSet" ADD CONSTRAINT "WorkoutSet_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "Workout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutSet" ADD CONSTRAINT "WorkoutSet_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutTemplate" ADD CONSTRAINT "WorkoutTemplate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutTemplateExercise" ADD CONSTRAINT "WorkoutTemplateExercise_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WorkoutTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutTemplateExercise" ADD CONSTRAINT "WorkoutTemplateExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- citext has no length, and Postgres has no unsigned types.
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_name_length" CHECK (char_length("name") <= 60 AND btrim("name"::text) <> '');
ALTER TABLE "WorkoutTemplate" ADD CONSTRAINT "WorkoutTemplate_name_length" CHECK (char_length("name") <= 80 AND btrim("name"::text) <> '');
ALTER TABLE "WorkoutTemplateExercise" ADD CONSTRAINT "WorkoutTemplateExercise_setCount_valid" CHECK ("setCount" BETWEEN 1 AND 50);
ALTER TABLE "Workout" ADD CONSTRAINT "Workout_minutes_in_a_day" CHECK ("minutes" BETWEEN 0 AND 1440);
ALTER TABLE "WorkoutSet" ADD CONSTRAINT "WorkoutSet_numbers_valid" CHECK (
  ("reps" IS NULL OR "reps" > 0)
  AND ("weightGrams" IS NULL OR "weightGrams" >= 0)
  AND ("durationSeconds" IS NULL OR "durationSeconds" > 0)
  AND ("distanceMeters" IS NULL OR "distanceMeters" > 0)
  AND ("reps" IS NOT NULL OR "durationSeconds" IS NOT NULL)
);

-- Accounts made before this get the same starter exercises as new ones (default-exercises.ts).
-- Unfinished sign-ups are left out: they get theirs when they choose a password.
INSERT INTO "Exercise" ("id", "userId", "name", "kind", "muscleGroup", "updatedAt")
SELECT gen_random_uuid()::text, "User"."id", starter."name", starter."kind"::"ExerciseKind", starter."muscleGroup"::"MuscleGroup", CURRENT_TIMESTAMP
FROM "User"
CROSS JOIN (VALUES
  ('Bench press', 'STRENGTH', 'CHEST'),
  ('Incline dumbbell press', 'STRENGTH', 'CHEST'),
  ('Push-up', 'BODYWEIGHT', 'CHEST'),
  ('Deadlift', 'STRENGTH', 'BACK'),
  ('Barbell row', 'STRENGTH', 'BACK'),
  ('Lat pulldown', 'STRENGTH', 'BACK'),
  ('Pull-up', 'BODYWEIGHT', 'BACK'),
  ('Overhead press', 'STRENGTH', 'SHOULDERS'),
  ('Lateral raise', 'STRENGTH', 'SHOULDERS'),
  ('Biceps curl', 'STRENGTH', 'ARMS'),
  ('Triceps pushdown', 'STRENGTH', 'ARMS'),
  ('Squat', 'STRENGTH', 'LEGS'),
  ('Leg press', 'STRENGTH', 'LEGS'),
  ('Romanian deadlift', 'STRENGTH', 'LEGS'),
  ('Calf raise', 'STRENGTH', 'LEGS'),
  ('Sit-up', 'BODYWEIGHT', 'CORE'),
  ('Hanging leg raise', 'BODYWEIGHT', 'CORE'),
  ('Running', 'CARDIO', 'LEGS'),
  ('Cycling', 'CARDIO', 'LEGS'),
  ('Rowing machine', 'CARDIO', 'FULL_BODY')
) AS starter ("name", "kind", "muscleGroup")
WHERE "User"."passwordHash" IS NOT NULL;
