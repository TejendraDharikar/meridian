import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPathParam, readQueryString } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { BudgetService } from "../services/budget.service.js";
import { toBudgetResponse } from "./budget-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface BudgetController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
}

export function createBudgetController(service: BudgetService): BudgetController {
  return {
    list: async (req, res) => {
      const body: Schemas["BudgetMonth"] = await service.listForMonth(
        getAuthenticatedUserId(req),
        readQueryString(req, "month"),
      );
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createBudget">(req);
      const budget = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toBudgetResponse(budget));
    },

    update: async (req, res) => {
      const { amountMinor } = getContractBody<"updateBudget">(req);
      const budget = await service.updateAmount(
        getAuthenticatedUserId(req),
        readPathParam(req, "budgetId"),
        amountMinor,
      );
      res.json(toBudgetResponse(budget));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "budgetId"));
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
