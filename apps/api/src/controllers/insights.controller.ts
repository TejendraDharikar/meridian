import type { Request, Response } from "express";
import type { Schemas } from "../http/contract-types.js";
import { readQueryString } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { InsightPeriod } from "../services/insight-period.js";
import type { InsightsService } from "../services/insights.service.js";

const PERIODS: readonly InsightPeriod[] = ["WEEK", "MONTH", "YEAR"];

type Handler = (req: Request, res: Response) => Promise<void>;

export interface InsightsController {
  get: Handler;
}

/** The contract allows only PERIODS; this narrows the string without a cast. */
function readPeriod(req: Request): InsightPeriod {
  const value = readQueryString(req, "period");
  const period = PERIODS.find((candidate) => candidate === value);
  if (!period) throw new TypeError(`Unknown period ${value}`);
  return period;
}

export function createInsightsController(service: InsightsService): InsightsController {
  return {
    get: async (req, res) => {
      const body: Schemas["Insights"] = await service.getInsights(
        getAuthenticatedUserId(req),
        readPeriod(req),
        readQueryString(req, "date"),
      );
      res.json(body);
    },
  };
}
