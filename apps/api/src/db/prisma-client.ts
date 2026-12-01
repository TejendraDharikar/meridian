import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { type PgPoolOptions, toPgPoolConfig } from "./pg-pool-config.js";

/**
 * Creates the single Prisma client for the process. Prisma 7 talks to Postgres through the `pg`
 * driver adapter.
 */
export function createPrismaClient(databaseUrl: string, options: PgPoolOptions = {}): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg(toPgPoolConfig(databaseUrl, options)) });
}

export type { PrismaClient };
