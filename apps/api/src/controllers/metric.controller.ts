import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryString, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { MetricService } from "../services/metric.service.js";
import { toMetricEntryResponse, toMetricResponse } from "./metric-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface MetricController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  listEntries: Handler;
  upsertEntry: Handler;
  removeEntry: Handler;
}

export function createMetricController(service: MetricService): MetricController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), readPageRequest(req));
      const body: Schemas["MetricPage"] = {
        items: page.items.map(toMetricResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createMetric">(req);
      const metric = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toMetricResponse(metric));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateMetric">(req);
      const metric = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "metricId"),
        input,
      );
      res.json(toMetricResponse(metric));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "metricId"));
      res.status(HTTP_NO_CONTENT).end();
    },

    listEntries: async (req, res) => {
      const page = await service.listEntries(
        getAuthenticatedUserId(req),
        readPathParam(req, "metricId"),
        {
          from: readOptionalQueryString(req, "from"),
          to: readOptionalQueryString(req, "to"),
          ...readPageRequest(req),
        },
      );
      const body: Schemas["MetricEntryPage"] = {
        items: page.items.map(toMetricEntryResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    upsertEntry: async (req, res) => {
      const { value } = getContractBody<"upsertMetricEntry">(req);
      const entry = await service.upsertEntry(
        getAuthenticatedUserId(req),
        readPathParam(req, "metricId"),
        readPathParam(req, "date"),
        value,
      );
      res.json(toMetricEntryResponse(entry));
    },

    removeEntry: async (req, res) => {
      await service.deleteEntry(
        getAuthenticatedUserId(req),
        readPathParam(req, "metricId"),
        readPathParam(req, "date"),
      );
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
