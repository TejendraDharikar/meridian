import { Router } from "express";
import type { HealthController } from "../controllers/health.controller.js";

export function createHealthRouter(controller: HealthController): Router {
  const router = Router();
  router.get("/healthz", controller.getHealth);
  router.get("/readyz", controller.getReadiness);
  return router;
}
