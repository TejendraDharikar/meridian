import { NetworkOnly, type PrecacheEntry, Serwist, type SerwistGlobalConfig } from "serwist";
import { OFFLINE_PATH } from "../lib/offline";
import { openPage } from "./open-page";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    /** The build's files, injected by @serwist/turbopack when it bundles this worker. */
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/**
 * Query parameters to ignore when looking up a kept page. Pages read their state (`?date=`,
 * `?month=`) in the browser, so every query maps to the page's one kept copy. Next adds `_rsc` to
 * its own data requests, which must never get a page back, so that one is never ignored.
 */
const PAGE_STATE_PARAMS = /^(?!_rsc$)/;

function isPageNavigation({ request }: { request: Request }): boolean {
  return request.mode === "navigate";
}

/**
 * Keeps the app on the device (ADR 0025): the build's code and fonts, the signed-in pages and the
 * offline page, all served from the device. Their data is saved separately by the app, so pages
 * open offline with it. Any other page needs the network, and shows the offline page without it.
 * API calls (/v1) are never matched by any rule, so the browser handles them as usual and
 * personal data never enters this worker's caches.
 */
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    // Each deploy's worker drops the previous deploy's files.
    cleanupOutdatedCaches: true,
    ignoreURLParametersMatching: [PAGE_STATE_PARAMS],
  },
  // Take over open tabs at once, so a new deploy's files are used from the next page load.
  skipWaiting: true,
  clientsClaim: true,
  disableDevLogs: true,
  runtimeCaching: [{ matcher: isPageNavigation, handler: new NetworkOnly() }],
  fallbacks: { entries: [{ url: OFFLINE_PATH, matcher: isPageNavigation }] },
});

serwist.addEventListeners();

// Reminders (ADR 0035). The page to open is the notification's data, set in lib/notifications.ts.
self.addEventListener("notificationclick", (event) => {
  const path: unknown = event.notification.data;
  event.notification.close();
  if (typeof path === "string") event.waitUntil(openPage(self.clients, path));
});
