import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryString, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import { PLAN_STATUSES, type PlanStatus } from "../services/plan-status.js";
import type { PlanService } from "../services/plan.service.js";
import { toPlanResponse } from "./plan-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface PlanController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
}

function readStatusFilter(req: Request): PlanStatus | undefined {
  const status = readOptionalQueryString(req, "status");
  return PLAN_STATUSES.find((known) => known === status);
}

export function createPlanController(service: PlanService): PlanController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), {
        status: readStatusFilter(req),
        ...readPageRequest(req),
      });
      const body: Schemas["PlanPage"] = {
        items: page.items.map(toPlanResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createPlan">(req);
      const plan = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toPlanResponse(plan));
    },

    update: async (req, res) => {
      const input = getContractBody<"updatePlan">(req);
      const plan = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "planId"),
        input,
      );
      res.json(toPlanResponse(plan));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "planId"));
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
