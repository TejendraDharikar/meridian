import type { Request, Response } from "express";
import { getContractBody } from "../http/contract-types.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { UserService } from "../services/user.service.js";
import { toUserResponse } from "./user-response.js";

export interface UserController {
  getCurrentUser: (req: Request, res: Response) => Promise<void>;
  updateCurrentUser: (req: Request, res: Response) => Promise<void>;
}

export function createUserController(userService: UserService): UserController {
  return {
    getCurrentUser: async (req, res) => {
      const user = await userService.getCurrentUser(getAuthenticatedUserId(req));
      res.json(toUserResponse(user));
    },

    updateCurrentUser: async (req, res) => {
      const changes = getContractBody<"updateCurrentUser">(req);
      const user = await userService.updateCurrentUser(getAuthenticatedUserId(req), changes);
      res.json(toUserResponse(user));
    },
  };
}
