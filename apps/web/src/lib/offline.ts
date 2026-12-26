/** The page shown when a page cannot load without a connection (app/offline, ADR 0025). */
export const OFFLINE_PATH = "/offline";

/** Built from src/service-worker and served by app/serwist/[path]/route.ts. */
export const SERVICE_WORKER_URL = "/serwist/sw.js";

/**
 * The signed-in pages kept on the device, so each opens without a connection. They are static and
 * hold no personal data: their data comes from the API in the browser.
 */
export const OFFLINE_APP_PAGES = [
  "/today",
  "/money",
  "/gym",
  "/insights",
  "/more",
  "/plans",
  "/projects",
  "/metrics",
  "/settings",
] as const;
