import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryInteger, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import { DEFAULT_GYM_TREND_WEEKS, type GymTrendService } from "../services/gym-trend.service.js";
import type { WorkoutService } from "../services/workout.service.js";
import { toWorkoutResponse } from "./gym-response.js";

const HTTP_OK = 200;
const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface WorkoutController {
  list: Handler;
  create: Handler;
  replace: Handler;
  remove: Handler;
  trend: Handler;
}

export function createWorkoutController(
  service: WorkoutService,
  trends: GymTrendService,
): WorkoutController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), readPageRequest(req));
      const body: Schemas["WorkoutPage"] = {
        items: page.items.map(toWorkoutResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createWorkout">(req);
      const { record, isNew } = await service.create(getAuthenticatedUserId(req), input);
      // 200 tells a retrying device its earlier save went through (ADR 0025).
      res.status(isNew ? HTTP_CREATED : HTTP_OK).json(toWorkoutResponse(record));
    },

    replace: async (req, res) => {
      const workout = await service.replace(
        getAuthenticatedUserId(req),
        readPathParam(req, "workoutId"),
        getContractBody<"replaceWorkout">(req),
      );
      res.json(toWorkoutResponse(workout));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "workoutId"));
      res.status(HTTP_NO_CONTENT).end();
    },

    trend: async (req, res) => {
      const body: Schemas["GymTrend"] = await trends.getTrend(
        getAuthenticatedUserId(req),
        readOptionalQueryInteger(req, "weeks") ?? DEFAULT_GYM_TREND_WEEKS,
      );
      res.json(body);
    },
  };
}
