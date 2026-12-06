import { NetworkOnly, type PrecacheEntry, Serwist, type SerwistGlobalConfig } from "serwist";
import { OFFLINE_PATH } from "../lib/offline";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    /** The build's files, injected by @serwist/turbopack when it bundles this worker. */
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

function isPageNavigation({ request }: { request: Request }): boolean {
  return request.mode === "navigate";
}

/**
 * Keeps the app's code and the offline page on the device (ADR 0025). Pages themselves still need
 * the network, because their data comes from the API. When one cannot load, the offline page is
 * shown instead of the browser's error. API calls (/v1) are never matched by any rule, so the
 * browser handles them as usual and personal data never enters this worker's caches.
 */
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Each deploy's worker drops the previous deploy's files.
  precacheOptions: { cleanupOutdatedCaches: true },
  // Take over open tabs at once, so a new deploy's offline page is used without a restart.
  skipWaiting: true,
  clientsClaim: true,
  // Starts the page request while the worker boots, so pages are not slower for having it.
  navigationPreload: true,
  disableDevLogs: true,
  runtimeCaching: [{ matcher: isPageNavigation, handler: new NetworkOnly() }],
  fallbacks: { entries: [{ url: OFFLINE_PATH, matcher: isPageNavigation }] },
});

serwist.addEventListeners();
