import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run their own API and web servers on separate ports, against a separate
// database, so they never disturb `pnpm dev` or the demo data.
const E2E_API_PORT = 4100;
const E2E_WEB_PORT = 3100;
const E2E_DATABASE_NAME = "meridian_e2e";
const API_DIRECTORY = "../../apps/api";
const WEB_DIRECTORY = "../../apps/web";
const API_ENV_FILE = `${API_DIRECTORY}/.env`;
const SERVER_START_TIMEOUT_MS = 240_000;
const isCI = Boolean(process.env.CI);
// Both servers share it, so every test goes through the production path: the web proxy adds it and
// the API's origin guard checks it (ADR 0012). Test-only value.
const E2E_TIME_ZONE = "Asia/Kathmandu";
const E2E_ORIGIN_SECRET = "e2e-only-origin-secret-not-for-real-use";

/**
 * E2E_DATABASE_URL when set (CI); otherwise the developer's DATABASE_URL pointed at the e2e database.
 */
function resolveE2eDatabaseUrl(): string {
  if (process.env.E2E_DATABASE_URL) return process.env.E2E_DATABASE_URL;
  if (!existsSync(API_ENV_FILE)) {
    throw new Error(`Set E2E_DATABASE_URL or create ${API_ENV_FILE} (copy .env.example).`);
  }
  const developmentUrl = parseEnv(readFileSync(API_ENV_FILE, "utf8")).DATABASE_URL;
  if (!developmentUrl) throw new Error(`DATABASE_URL is missing from ${API_ENV_FILE}`);
  const url = new URL(developmentUrl);
  url.pathname = `/${E2E_DATABASE_NAME}`;
  return url.toString();
}

const webOrigin = `http://localhost:${E2E_WEB_PORT}`;
const apiOrigin = `http://localhost:${E2E_API_PORT}`;

export default defineConfig({
  testDir: "./specs",
  // Generous: signing up waits for a real email to arrive in Mailpit.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: webOrigin,
    trace: "retain-on-failure",
    // Sign-up stores the browser's time zone, and tests compute "today" in Kathmandu (the
    // default). Pinning the browser keeps both on the same date on any machine at any hour;
    // GitHub's runners are on UTC, which is a day behind Kathmandu from 18:15 UTC.
    timezoneId: E2E_TIME_ZONE,
    // The production build installs a service worker that downloads the whole app in the
    // background. Only specs/offline.spec.ts, which tests it, turns it back on.
    serviceWorkers: "block",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      name: "api",
      cwd: API_DIRECTORY,
      command: "pnpm exec prisma migrate deploy && pnpm exec tsx src/server.ts",
      url: `${apiOrigin}/readyz`,
      // Show API warnings and errors (LOG_LEVEL=warn) in the test output to debug failures.
      stdout: "pipe",
      stderr: "pipe",
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        NODE_ENV: "test",
        PORT: String(E2E_API_PORT),
        LOG_LEVEL: "warn",
        DATABASE_URL: resolveE2eDatabaseUrl(),
        CORS_ALLOWED_ORIGINS: webOrigin,
        // Test-only keys; never used outside this throwaway server.
        ACCESS_TOKEN_SECRET: "e2e-only-access-token-secret-not-for-real-use",
        CODE_HASH_SECRET: "e2e-only-code-hash-secret-not-for-real-use!!",
        // Mailpit from docker-compose.yml; the tests read codes from its API.
        SMTP_HOST: "localhost",
        SMTP_PORT: "1025",
        // Every test shares one IP behind the web proxy, so lift the per-IP auth limits.
        AUTH_CREDENTIALS_RATE_LIMIT: "1000",
        AUTH_ACCOUNT_RATE_LIMIT: "1000",
        AUTH_REFRESH_RATE_LIMIT: "1000",
        ORIGIN_SECRET: E2E_ORIGIN_SECRET,
      },
    },
    {
      name: "web",
      cwd: WEB_DIRECTORY,
      // A production build, so tests see the same proxy and bundling as real users.
      command: `pnpm exec next build && pnpm exec next start --port ${E2E_WEB_PORT}`,
      url: `${webOrigin}/login`,
      reuseExistingServer: false,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        API_INTERNAL_URL: apiOrigin,
        NEXT_DIST_DIR: ".next-e2e",
        SITE_URL: webOrigin,
        ORIGIN_SECRET: E2E_ORIGIN_SECRET,
      },
    },
  ],
});
