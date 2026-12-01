import { defineConfig } from "vitest/config";

const INTEGRATION_TEST_TIMEOUT_MS = 30_000;
// Pulling the Postgres image and running migrations can take a while on a cold machine.
const CONTAINER_STARTUP_TIMEOUT_MS = 180_000;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts", "tests/http/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/integration/global-setup.ts"],
          testTimeout: INTEGRATION_TEST_TIMEOUT_MS,
          hookTimeout: CONTAINER_STARTUP_TIMEOUT_MS,
          // One shared database container; run files one at a time so tests do not race on rows.
          fileParallelism: false,
        },
      },
    ],
  },
});
