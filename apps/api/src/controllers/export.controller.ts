import type { Request, Response } from "express";
import { readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import {
  EXPORT_DATASETS,
  type ExportDataset,
  type ExportService,
} from "../services/export.service.js";

const CSV_CONTENT_TYPE = "text/csv; charset=utf-8";

type Handler = (req: Request, res: Response) => Promise<void>;

export interface ExportController {
  download: Handler;
}

/** The contract has already limited `dataset` to the enum; this narrows the type. */
function readDataset(req: Request): ExportDataset {
  const dataset = readPathParam(req, "dataset");
  const known = EXPORT_DATASETS.find((name) => name === dataset);
  if (!known) throw new TypeError(`Unknown export dataset ${dataset}`);
  return known;
}

export function createExportController(service: ExportService): ExportController {
  return {
    download: async (req, res) => {
      const file = await service.export(getAuthenticatedUserId(req), readDataset(req));
      res
        .type(CSV_CONTENT_TYPE)
        .attachment(file.fileName)
        // Personal data: never keep a copy in a shared cache.
        .set("Cache-Control", "no-store")
        .send(file.csv);
    },
  };
}
