import { Router } from "express";
import type { InsightsController } from "../controllers/insights.controller.js";

export function createInsightsRouter(controller: InsightsController): Router {
  const router = Router();
  router.get("/v1/insights", controller.get);
  return router;
}
