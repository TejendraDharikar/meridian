-- Metric goals (ADR 0026): two nullable columns, so the API running before this deploy keeps
-- working. Existing metrics start with no goal; the owner sets them by hand.
-- AlterTable
ALTER TABLE "Metric" ADD COLUMN     "goalMin" DOUBLE PRECISION,
ADD COLUMN     "goalMax" DOUBLE PRECISION;

ALTER TABLE "Metric" ADD CONSTRAINT "Metric_goal_min_not_above_max" CHECK ("goalMin" IS NULL OR "goalMax" IS NULL OR "goalMin" <= "goalMax");
