-- Body profile (ADR 0040): a new table only, so the API running before this deploy keeps working.
-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('FEMALE', 'MALE');

-- CreateEnum
CREATE TYPE "ActivityLevel" AS ENUM ('SEDENTARY', 'LIGHT', 'MODERATE', 'ACTIVE', 'VERY_ACTIVE');

-- CreateTable
CREATE TABLE "BodyProfile" (
    "userId" CHAR(36) NOT NULL,
    "heightMillimeters" SMALLINT,
    "birthDate" DATE,
    "sex" "Sex",
    "activityLevel" "ActivityLevel",
    "goalWeightGrams" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BodyProfile_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "BodyProfile" ADD CONSTRAINT "BodyProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BodyProfile" ADD CONSTRAINT "BodyProfile_ranges_valid" CHECK (
  ("heightMillimeters" IS NULL OR "heightMillimeters" BETWEEN 500 AND 2500)
  AND ("goalWeightGrams" IS NULL OR "goalWeightGrams" BETWEEN 20000 AND 400000)
);
