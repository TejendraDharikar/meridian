import type { PrismaClient } from "../db/prisma-client.js";

/** Database access needed by the readiness check. */
export interface HealthRepository {
  pingDatabase(): Promise<void>;
}

export class PrismaHealthRepository implements HealthRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async pingDatabase(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}
