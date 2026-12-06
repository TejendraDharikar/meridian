import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  return onlineManager.subscribe(onChange);
}

function isOffline(): boolean {
  return !onlineManager.isOnline();
}

function isOfflineOnServer(): boolean {
  return false;
}

/** Whether the app knows it is offline. Queries are paused then, so only saved data shows. */
export function useIsOffline(): boolean {
  return useSyncExternalStore(subscribe, isOffline, isOfflineOnServer);
}
