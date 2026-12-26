import { Router } from "express";
import type { BodyProfileController } from "../controllers/body-profile.controller.js";

export function createBodyProfileRouter(controller: BodyProfileController): Router {
  const router = Router();
  router.get("/v1/body-profile", controller.get);
  router.put("/v1/body-profile", controller.save);
  return router;
}
