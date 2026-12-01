import { Router } from "express";
import type { UserController } from "../controllers/user.controller.js";

export function createUserRouter(controller: UserController): Router {
  const router = Router();
  router.get("/v1/me", controller.getCurrentUser);
  router.patch("/v1/me", controller.updateCurrentUser);
  return router;
}
