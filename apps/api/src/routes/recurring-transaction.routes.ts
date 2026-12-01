import { Router } from "express";
import type { RecurringTransactionController } from "../controllers/recurring-transaction.controller.js";

const BASE = "/v1/recurring-transactions";

export function createRecurringTransactionRouter(
  controller: RecurringTransactionController,
): Router {
  const router = Router();
  router.get(BASE, controller.list);
  router.post(BASE, controller.create);
  // Before the `:recurringTransactionId` routes, so "apply-due" is never read as an id.
  router.post(`${BASE}/apply-due`, controller.applyDue);
  router.patch(`${BASE}/:recurringTransactionId`, controller.update);
  router.delete(`${BASE}/:recurringTransactionId`, controller.remove);
  router.post(`${BASE}/:recurringTransactionId/pause`, controller.pause);
  router.post(`${BASE}/:recurringTransactionId/resume`, controller.resume);
  return router;
}
