import { act } from "@testing-library/react-native";

// Longer than VirtualizedList's 50 ms batching period.
const LIST_UPDATE_WAIT_MS = 100;

/** Lets time pass inside act, so timer-driven renders (lists, throttled saves) do not warn. */
export async function waitInAct(ms: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

/** Lets a list finish the renders it schedules on a timer. Use in afterEach. */
export function waitForListUpdates(): Promise<void> {
  return waitInAct(LIST_UPDATE_WAIT_MS);
}

/** Longer than an offline save's first automatic retry, one second after a dropped connection. */
export const RETRY_WAIT_MS = 2500;
