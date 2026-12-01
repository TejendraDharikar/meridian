import { defineConfig } from "prisma/config";
import { loadEnvFileIfPresent } from "./src/config/load-env-file.js";

// The Prisma CLI no longer reads .env itself (Prisma 7+).
loadEnvFileIfPresent();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Optional so `prisma generate` works in CI without a database.
  datasource: { url: process.env.DATABASE_URL },
});
