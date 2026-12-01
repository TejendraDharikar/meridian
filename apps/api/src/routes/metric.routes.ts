import { Router } from "express";
import type { MetricController } from "../controllers/metric.controller.js";

export function createMetricRouter(controller: MetricController): Router {
  const router = Router();
  router.get("/v1/metrics", controller.list);
  router.post("/v1/metrics", controller.create);
  router.patch("/v1/metrics/:metricId", controller.update);
  router.delete("/v1/metrics/:metricId", controller.remove);
  router.get("/v1/metrics/:metricId/entries", controller.listEntries);
  router.put("/v1/metrics/:metricId/entries/:date", controller.upsertEntry);
  router.delete("/v1/metrics/:metricId/entries/:date", controller.removeEntry);
  return router;
}
