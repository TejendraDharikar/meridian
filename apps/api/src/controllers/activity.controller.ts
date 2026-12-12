import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readPathParam, readQueryString } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { ActivityService } from "../services/activity.service.js";
import { toActivityResponse } from "./activity-response.js";

const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface ActivityController {
  list: Handler;
  summary: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  moveUnfinished: Handler;
}

export function createActivityController(service: ActivityService): ActivityController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), {
        date: readQueryString(req, "date"),
        ...readPageRequest(req),
      });
      const body: Schemas["ActivityPage"] = {
        items: page.items.map(toActivityResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    summary: async (req, res) => {
      const summary = await service.summarizeDay(
        getAuthenticatedUserId(req),
        readQueryString(req, "date"),
      );
      const body: Schemas["ActivityDaySummary"] = summary;
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createActivity">(req);
      const { record, isNew } = await service.create(getAuthenticatedUserId(req), input);
      // 200 tells a retrying device its earlier save went through (ADR 0025).
      res.status(isNew ? HTTP_CREATED : HTTP_OK).json(toActivityResponse(record));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateActivity">(req);
      const activity = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "activityId"),
        input,
      );
      res.json(toActivityResponse(activity));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "activityId"));
      res.status(HTTP_NO_CONTENT).end();
    },

    moveUnfinished: async (req, res) => {
      const { fromDate, toDate } = getContractBody<"moveUnfinishedActivities">(req);
      const body: Schemas["MovedActivities"] = {
        moved: await service.moveUnfinished(getAuthenticatedUserId(req), fromDate, toDate),
      };
      res.json(body);
    },
  };
}
