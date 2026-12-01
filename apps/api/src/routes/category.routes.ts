import { Router } from "express";
import type { CategoryController } from "../controllers/category.controller.js";

export function createCategoryRouter(controller: CategoryController): Router {
  const router = Router();
  router.get("/v1/categories", controller.list);
  router.post("/v1/categories", controller.create);
  router.patch("/v1/categories/:categoryId", controller.update);
  router.delete("/v1/categories/:categoryId", controller.remove);
  return router;
}
