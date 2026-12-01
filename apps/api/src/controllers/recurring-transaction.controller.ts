import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { RecurringTransactionService } from "../services/recurring-transaction.service.js";
import { toRecurringTransactionResponse } from "./recurring-transaction-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;
const ID_PARAM = "recurringTransactionId";

type Handler = (req: Request, res: Response) => Promise<void>;

export interface RecurringTransactionController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  pause: Handler;
  resume: Handler;
  applyDue: Handler;
}

export function createRecurringTransactionController(
  service: RecurringTransactionService,
): RecurringTransactionController {
  return {
    list: async (req, res) => {
      const rules = await service.list(getAuthenticatedUserId(req));
      const body: Schemas["RecurringTransactionList"] = {
        items: rules.map(toRecurringTransactionResponse),
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createRecurringTransaction">(req);
      const rule = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toRecurringTransactionResponse(rule));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateRecurringTransaction">(req);
      const rule = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, ID_PARAM),
        input,
      );
      res.json(toRecurringTransactionResponse(rule));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, ID_PARAM));
      res.status(HTTP_NO_CONTENT).end();
    },

    pause: async (req, res) => {
      const rule = await service.pause(getAuthenticatedUserId(req), readPathParam(req, ID_PARAM));
      res.json(toRecurringTransactionResponse(rule));
    },

    resume: async (req, res) => {
      const rule = await service.resume(getAuthenticatedUserId(req), readPathParam(req, ID_PARAM));
      res.json(toRecurringTransactionResponse(rule));
    },

    applyDue: async (req, res) => {
      const body: Schemas["AppliedRecurringTransactions"] = {
        recorded: await service.applyDue(getAuthenticatedUserId(req)),
      };
      res.json(body);
    },
  };
}
