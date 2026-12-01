import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { RoutineService } from "../services/routine.service.js";
import { toRoutineResponse } from "./routine-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;
const ID_PARAM = "routineId";

type Handler = (req: Request, res: Response) => Promise<void>;

export interface RoutineController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  pause: Handler;
  resume: Handler;
  apply: Handler;
}

export function createRoutineController(service: RoutineService): RoutineController {
  return {
    list: async (req, res) => {
      const routines = await service.list(getAuthenticatedUserId(req));
      const body: Schemas["RoutineList"] = { items: routines.map(toRoutineResponse) };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createRoutine">(req);
      const routine = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toRoutineResponse(routine));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateRoutine">(req);
      const routine = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, ID_PARAM),
        input,
      );
      res.json(toRoutineResponse(routine));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, ID_PARAM));
      res.status(HTTP_NO_CONTENT).end();
    },

    pause: async (req, res) => {
      const routine = await service.pause(
        getAuthenticatedUserId(req),
        readPathParam(req, ID_PARAM),
      );
      res.json(toRoutineResponse(routine));
    },

    resume: async (req, res) => {
      const routine = await service.resume(
        getAuthenticatedUserId(req),
        readPathParam(req, ID_PARAM),
      );
      res.json(toRoutineResponse(routine));
    },

    apply: async (req, res) => {
      const { date } = getContractBody<"applyRoutines">(req);
      const body: Schemas["AppliedRoutines"] = {
        added: await service.applyToDay(getAuthenticatedUserId(req), date),
      };
      res.json(body);
    },
  };
}
