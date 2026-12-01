import { Router } from "express";
import type { ActivityController } from "../controllers/activity.controller.js";

export function createActivityRouter(controller: ActivityController): Router {
  const router = Router();
  router.get("/v1/activities", controller.list);
  router.post("/v1/activities", controller.create);
  // Registered before the :activityId routes so "summary" is never read as an ID.
  router.get("/v1/activities/summary", controller.summary);
  router.post("/v1/activities/move-unfinished", controller.moveUnfinished);
  router.patch("/v1/activities/:activityId", controller.update);
  router.delete("/v1/activities/:activityId", controller.remove);
  return router;
}
