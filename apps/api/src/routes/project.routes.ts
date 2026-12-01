import { Router } from "express";
import type { ProjectController } from "../controllers/project.controller.js";

export function createProjectRouter(controller: ProjectController): Router {
  const router = Router();
  router.get("/v1/projects", controller.list);
  router.post("/v1/projects", controller.create);
  router.patch("/v1/projects/:projectId", controller.update);
  router.delete("/v1/projects/:projectId", controller.remove);
  router.post("/v1/projects/:projectId/move", controller.move);
  return router;
}
