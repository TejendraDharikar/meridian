import type { Request, Response } from "express";
import { getContractBody, type Schemas } from "../http/contract-types.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { BodyProfileService } from "../services/body-profile.service.js";

export interface BodyProfileController {
  get: (req: Request, res: Response) => Promise<void>;
  save: (req: Request, res: Response) => Promise<void>;
}

export function createBodyProfileController(service: BodyProfileService): BodyProfileController {
  return {
    get: async (req, res) => {
      const body: Schemas["BodyProfile"] = await service.get(getAuthenticatedUserId(req));
      res.json(body);
    },

    save: async (req, res) => {
      const profile = getContractBody<"saveBodyProfile">(req);
      const body: Schemas["BodyProfile"] = await service.save(getAuthenticatedUserId(req), profile);
      res.json(body);
    },
  };
}
