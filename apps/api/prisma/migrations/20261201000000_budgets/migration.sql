-- Budgets (ADR 0018): one monthly spending limit per expense category. A new table only, so the
-- API running before this deploy is unaffected.
-- CreateTable
CREATE TABLE "Budget" (
    "id" CHAR(36) NOT NULL,
    "userId" CHAR(36) NOT NULL,
    "categoryId" CHAR(36) NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Budget_categoryId_key" ON "Budget"("categoryId");

-- CreateIndex
CREATE INDEX "Budget_userId_idx" ON "Budget"("userId");

-- AddForeignKey
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Postgres has no unsigned types; a limit of zero or less is never a budget.
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_amountMinor_positive" CHECK ("amountMinor" > 0);
