import { execFileSync } from "node:child_process";
import { PostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

// Same major version as docker-compose.yml so tests run against what we develop on.
const POSTGRES_IMAGE = "postgres:17";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

function applyMigrations(databaseUrl: string): void {
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
}

/** Starts one Postgres container for the whole integration run and applies the real migrations. */
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  const databaseUrl = container.getConnectionUri();
  applyMigrations(databaseUrl);
  project.provide("databaseUrl", databaseUrl);

  return async () => {
    await container.stop();
  };
}
