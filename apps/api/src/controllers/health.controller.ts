import type { components } from "@meridian/contract";
import type { Request, Response } from "express";
import type { HealthService } from "../services/health.service.js";

type HealthStatus = components["schemas"]["HealthStatus"];

const HEALTHY: HealthStatus = { status: "ok" };

// Function properties (not methods) so handlers can be passed to Express without binding `this`.
export interface HealthController {
  getHealth: (req: Request, res: Response) => void;
  getReadiness: (req: Request, res: Response) => Promise<void>;
}

export function createHealthController(healthService: HealthService): HealthController {
  return {
    /** Liveness: answers as long as the process can serve HTTP. */
    getHealth: (_req, res) => {
      res.json(HEALTHY);
    },

    /** Readiness: answers only when the database is reachable. Failures go to the error middleware. */
    getReadiness: async (_req, res) => {
      await healthService.assertReady();
      res.json(HEALTHY);
    },
  };
}
