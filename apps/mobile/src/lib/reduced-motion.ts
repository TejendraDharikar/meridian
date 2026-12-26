import { useSyncExternalStore } from "react";
import { AccessibilityInfo } from "react-native";

/** True until the phone has answered, so nothing moves for someone who asked for no motion. */
let isMotionReduced = true;
const listeners = new Set<() => void>();

function setMotionReduced(isReduced: boolean): void {
  isMotionReduced = isReduced;
  listeners.forEach((listener) => {
    listener();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reads the phone's "remove animations" setting and follows its changes. Call once at start-up. */
export function followReducedMotion(): void {
  AccessibilityInfo.isReduceMotionEnabled()
    .then(setMotionReduced)
    .catch(() => undefined);
  AccessibilityInfo.addEventListener("reduceMotionChanged", setMotionReduced);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, () => isMotionReduced);
}
