-- Routines (ADR 0023): new tables and a nullable column, so the API running before this deploy
-- keeps working.
-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "routineId" CHAR(36);

-- CreateTable
CREATE TABLE "Routine" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "categoryId" CHAR(36),
    "minutes" SMALLINT NOT NULL DEFAULT 0,
    "weekdays" SMALLINT[],
    "pausedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Routine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoutineOccurrence" (
    "routineId" CHAR(36) NOT NULL,
    "date" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoutineOccurrence_pkey" PRIMARY KEY ("routineId","date")
);

-- CreateIndex
CREATE INDEX "Routine_userId_idx" ON "Routine"("userId");

-- CreateIndex
CREATE INDEX "Routine_categoryId_idx" ON "Routine"("categoryId");

-- CreateIndex
CREATE INDEX "Activity_routineId_idx" ON "Activity"("routineId");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoutineOccurrence" ADD CONSTRAINT "RoutineOccurrence_routineId_fkey" FOREIGN KEY ("routineId") REFERENCES "Routine"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Postgres has no unsigned or set types: keep minutes in a day and weekdays real and non-empty.
ALTER TABLE "Routine" ALTER COLUMN "weekdays" SET NOT NULL;
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_minutes_in_a_day" CHECK ("minutes" BETWEEN 0 AND 1440);
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_weekdays_valid" CHECK (cardinality("weekdays") BETWEEN 1 AND 7 AND 1 <= ALL("weekdays") AND 7 >= ALL("weekdays"));
ALTER TABLE "Routine" ADD CONSTRAINT "Routine_title_not_blank" CHECK (btrim("title") <> '');
