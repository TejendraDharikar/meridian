import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { ExerciseService } from "../services/exercise.service.js";
import { toExerciseResponse } from "./gym-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface ExerciseController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  progress: Handler;
}

export function createExerciseController(service: ExerciseService): ExerciseController {
  return {
    list: async (req, res) => {
      const exercises = await service.list(getAuthenticatedUserId(req));
      const body: Schemas["ExerciseList"] = { items: exercises.map(toExerciseResponse) };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createExercise">(req);
      const exercise = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toExerciseResponse(exercise));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateExercise">(req);
      const exercise = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "exerciseId"),
        input,
      );
      res.json(toExerciseResponse(exercise));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "exerciseId"));
      res.status(HTTP_NO_CONTENT).end();
    },

    progress: async (req, res) => {
      const body: Schemas["ExerciseProgress"] = await service.getProgress(
        getAuthenticatedUserId(req),
        readPathParam(req, "exerciseId"),
      );
      res.json(body);
    },
  };
}
