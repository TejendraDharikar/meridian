import { Router } from "express";
import type { ExportController } from "../controllers/export.controller.js";

export function createExportRouter(controller: ExportController): Router {
  const router = Router();
  router.get("/v1/export/:dataset", controller.download);
  return router;
}
