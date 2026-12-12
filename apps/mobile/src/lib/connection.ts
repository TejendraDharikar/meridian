import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { AppState, type AppStateStatus } from "react-native";
import { useSyncExternalStore } from "react";

/**
 * Whether the phone can reach the internet. NetInfo leaves "reachable" unknown (null) until it has
 * checked, so only a definite "no" counts as offline: a wrong "offline" would hold back saves.
 */
export function isOnline({
  isConnected,
  isInternetReachable,
}: Pick<NetInfoState, "isConnected" | "isInternetReachable">): boolean {
  return isConnected !== false && isInternetReachable !== false;
}

/**
 * TanStack Query learns about connections from browser events, which React Native lacks. This
 * tells it instead: offline, queries pause and show saved data, and they refetch on reconnect.
 */
export function followDeviceConnection(): void {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(isOnline(state));
    }),
  );
}

function isActive(status: AppStateStatus): boolean {
  return status === "active";
}

/** Refetches out-of-date screens when the app comes back to the front, as a browser tab does. */
export function followAppFocus(): void {
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener("change", (status) => {
      setFocused(isActive(status));
    });
    return () => {
      subscription.remove();
    };
  });
}

function subscribeToConnection(listener: () => void): () => void {
  return onlineManager.subscribe(listener);
}

export function useIsOffline(): boolean {
  return useSyncExternalStore(subscribeToConnection, () => !onlineManager.isOnline());
}
