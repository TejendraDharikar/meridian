import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { WorkoutTemplateService } from "../services/workout-template.service.js";
import { toWorkoutTemplateResponse } from "./gym-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface WorkoutTemplateController {
  list: Handler;
  create: Handler;
  replace: Handler;
  remove: Handler;
}

export function createWorkoutTemplateController(
  service: WorkoutTemplateService,
): WorkoutTemplateController {
  return {
    list: async (req, res) => {
      const templates = await service.list(getAuthenticatedUserId(req));
      const body: Schemas["WorkoutTemplateList"] = {
        items: templates.map(toWorkoutTemplateResponse),
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createWorkoutTemplate">(req);
      const template = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toWorkoutTemplateResponse(template));
    },

    replace: async (req, res) => {
      const template = await service.replace(
        getAuthenticatedUserId(req),
        readPathParam(req, "workoutTemplateId"),
        getContractBody<"replaceWorkoutTemplate">(req),
      );
      res.json(toWorkoutTemplateResponse(template));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "workoutTemplateId"));
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
