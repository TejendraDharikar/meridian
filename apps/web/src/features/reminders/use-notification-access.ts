"use client";

import { useSyncExternalStore } from "react";
import { type NotificationAccess, notificationAccess } from "@/lib/notifications";

/** Browsers do not announce a changed permission everywhere, so look again on coming back. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

export function useNotificationAccess(): NotificationAccess {
  return useSyncExternalStore(subscribe, notificationAccess, () => "unsupported" as const);
}
