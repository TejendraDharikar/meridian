import { Router } from "express";
import type { BudgetController } from "../controllers/budget.controller.js";

export function createBudgetRouter(controller: BudgetController): Router {
  const router = Router();
  router.get("/v1/budgets", controller.list);
  router.post("/v1/budgets", controller.create);
  router.patch("/v1/budgets/:budgetId", controller.update);
  router.delete("/v1/budgets/:budgetId", controller.remove);
  return router;
}
