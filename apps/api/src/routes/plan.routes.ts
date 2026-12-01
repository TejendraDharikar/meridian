import { Router } from "express";
import type { PlanController } from "../controllers/plan.controller.js";

export function createPlanRouter(controller: PlanController): Router {
  const router = Router();
  router.get("/v1/plans", controller.list);
  router.post("/v1/plans", controller.create);
  router.patch("/v1/plans/:planId", controller.update);
  router.delete("/v1/plans/:planId", controller.remove);
  return router;
}
