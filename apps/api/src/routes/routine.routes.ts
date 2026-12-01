import { Router } from "express";
import type { RoutineController } from "../controllers/routine.controller.js";

const BASE = "/v1/routines";

export function createRoutineRouter(controller: RoutineController): Router {
  const router = Router();
  router.get(BASE, controller.list);
  router.post(BASE, controller.create);
  // Before the `:routineId` routes, so "apply" is never read as an id.
  router.post(`${BASE}/apply`, controller.apply);
  router.patch(`${BASE}/:routineId`, controller.update);
  router.delete(`${BASE}/:routineId`, controller.remove);
  router.post(`${BASE}/:routineId/pause`, controller.pause);
  router.post(`${BASE}/:routineId/resume`, controller.resume);
  return router;
}
