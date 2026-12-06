"use client";

import { useEffect } from "react";
import { SERVICE_WORKER_URL } from "@/lib/offline";

/**
 * Installs the service worker that keeps the app's code on the device (ADR 0025). Production only:
 * in development it would serve stale code after every edit.
 */
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      // Always fetch the worker itself fresh, so a deploy reaches phones on their next visit.
      .register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Blocked, e.g. in some private windows: the app still works, only not offline.
      });
  }, []);
  return null;
}
