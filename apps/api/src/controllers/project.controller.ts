import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryString, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import { PROJECT_STATUSES, type ProjectStatus } from "../services/project-board.js";
import type { ProjectService } from "../services/project.service.js";
import { toProjectResponse } from "./project-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;

type Handler = (req: Request, res: Response) => Promise<void>;

export interface ProjectController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
  move: Handler;
}

function readStatusFilter(req: Request): ProjectStatus | undefined {
  const status = readOptionalQueryString(req, "status");
  return PROJECT_STATUSES.find((known) => known === status);
}

export function createProjectController(service: ProjectService): ProjectController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), {
        status: readStatusFilter(req),
        ...readPageRequest(req),
      });
      const body: Schemas["ProjectPage"] = {
        items: page.items.map(toProjectResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createProject">(req);
      const project = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toProjectResponse(project));
    },

    update: async (req, res) => {
      const input = getContractBody<"updateProject">(req);
      const project = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "projectId"),
        input,
      );
      res.json(toProjectResponse(project));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "projectId"));
      res.status(HTTP_NO_CONTENT).end();
    },

    move: async (req, res) => {
      const { status, position } = getContractBody<"moveProject">(req);
      const project = await service.move(
        getAuthenticatedUserId(req),
        readPathParam(req, "projectId"),
        status,
        position,
      );
      res.json(toProjectResponse(project));
    },
  };
}
