import { Router } from "express";
import type { MoneySummaryController } from "../controllers/money-summary.controller.js";
import type { TransactionController } from "../controllers/transaction.controller.js";

export function createMoneyRouter(
  transactions: TransactionController,
  summaries: MoneySummaryController,
): Router {
  const router = Router();
  router.get("/v1/transactions", transactions.list);
  router.post("/v1/transactions", transactions.create);
  router.patch("/v1/transactions/:transactionId", transactions.update);
  router.delete("/v1/transactions/:transactionId", transactions.remove);
  router.get("/v1/money/summary", summaries.monthlySummary);
  router.get("/v1/money/spend-by-category", summaries.spendByCategory);
  router.get("/v1/money/trend", summaries.trend);
  return router;
}
