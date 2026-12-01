import type { Request, Response } from "express";
import type { Schemas } from "../http/contract-types.js";
import {
  readOptionalQueryInteger,
  readOptionalQueryString,
  readQueryString,
} from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import {
  DEFAULT_TREND_LENGTH,
  type MoneySummaryService,
  TREND_LENGTHS,
  type TrendLength,
} from "../services/money-summary.service.js";

type Handler = (req: Request, res: Response) => Promise<void>;

export interface MoneySummaryController {
  monthlySummary: Handler;
  spendByCategory: Handler;
  trend: Handler;
}

/** The contract allows only TREND_LENGTHS; this narrows the number without a cast. */
function readTrendLength(req: Request): TrendLength {
  const months = readOptionalQueryInteger(req, "months");
  return TREND_LENGTHS.find((length) => length === months) ?? DEFAULT_TREND_LENGTH;
}

export function createMoneySummaryController(service: MoneySummaryService): MoneySummaryController {
  return {
    monthlySummary: async (req, res) => {
      const body: Schemas["MonthlyMoneySummary"] = await service.getMonthlySummary(
        getAuthenticatedUserId(req),
        readQueryString(req, "month"),
      );
      res.json(body);
    },

    spendByCategory: async (req, res) => {
      const body: Schemas["SpendByCategory"] = await service.getSpendByCategory(
        getAuthenticatedUserId(req),
        readQueryString(req, "month"),
        readOptionalQueryString(req, "currency"),
      );
      res.json(body);
    },

    trend: async (req, res) => {
      const body: Schemas["MoneyTrend"] = await service.getTrend(
        getAuthenticatedUserId(req),
        readQueryString(req, "month"),
        readTrendLength(req),
        readOptionalQueryString(req, "currency"),
      );
      res.json(body);
    },
  };
}
