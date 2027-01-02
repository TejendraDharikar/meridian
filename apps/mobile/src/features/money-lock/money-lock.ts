import { AppState } from "react-native";
import { z } from "zod";
import type { Confirmation, DeviceLock } from "@/lib/device-lock";
import type { DeviceRecord } from "@/lib/device-record";
import type { SetScreenPrivate } from "@/lib/screen-privacy";

/** Long enough to copy an amount from another app without being asked again. */
export const RELOCK_AFTER_MS = 60_000;

const UNLOCK_REASON = "Unlock Money";
const TURN_ON_REASON = "Lock Money on this phone";
const TURN_OFF_REASON = "Stop locking Money";

const ON_RECORD = { isOn: true };
const recordSchema = z.object({ isOn: z.literal(true) });

export type MoneyLockState = "off" | "locked" | "unlocked";

/** Hides amounts until the phone's fingerprint or screen lock is given (ADR 0046). */
export interface MoneyLock {
  /** Reads whether it is on. It starts locked. */
  load: () => Promise<void>;
  state: () => MoneyLockState;
  subscribe: (listener: () => void) => () => void;
  unlock: () => Promise<Confirmation>;
  /** Turning it on or off asks too, so nobody else can, and so that it is known to work. */
  setOn: (isOn: boolean) => Promise<Confirmation>;
  /** Call when the app leaves the screen, and when it returns. */
  noteAway: () => void;
  noteReturn: () => void;
  /** Turns it off for the next person to sign in on this phone. */
  forget: () => Promise<void>;
}

export function createMoneyLock(record: DeviceRecord, deviceLock: DeviceLock): MoneyLock {
  let state: MoneyLockState = "off";
  let awaySince: number | undefined;
  let asking: Promise<Confirmation> | undefined;
  const listeners = new Set<() => void>();

  const set = (next: MoneyLockState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  // One question at a time: a second one would make Android close the first.
  const ask = (reason: string) => {
    asking ??= deviceLock.confirm(reason).finally(() => {
      asking = undefined;
    });
    return asking;
  };

  const askThenSet = async (reason: string, next: MoneyLockState) => {
    const confirmation = await ask(reason);
    if (confirmation === "confirmed") {
      // Typing a PIN happens outside the app, which is not being away from it.
      awaySince = undefined;
      set(next);
    }
    return confirmation;
  };

  return {
    async load() {
      if (recordSchema.safeParse(await record.read()).success) set("locked");
    },
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    unlock: () => askThenSet(UNLOCK_REASON, "unlocked"),
    async setOn(isOn) {
      const confirmation = isOn
        ? await askThenSet(TURN_ON_REASON, "unlocked")
        : await askThenSet(TURN_OFF_REASON, "off");
      if (confirmation === "confirmed") await record.write(isOn ? ON_RECORD : null);
      return confirmation;
    },
    noteAway() {
      awaySince = Date.now();
    },
    noteReturn() {
      if (awaySince === undefined) return;
      const awayFor = Date.now() - awaySince;
      awaySince = undefined;
      // Less than nothing means the phone's clock was set back.
      const isLongAway = awayFor < 0 || awayFor >= RELOCK_AFTER_MS;
      if (state === "unlocked" && isLongAway) set("locked");
    },
    async forget() {
      set("off");
      await record.write(null);
    },
  };
}

/** Locks Money again once the app has been away for a while. */
export function lockMoneyWhenAway(moneyLock: MoneyLock): void {
  AppState.addEventListener("change", (status) => {
    if (status === "background") moneyLock.noteAway();
    if (status === "active") moneyLock.noteReturn();
  });
}

/** Hides the app in the list of recent apps while the lock is on and amounts can be seen. */
export function hideScreenWhileUnlocked(
  moneyLock: MoneyLock,
  setScreenPrivate: SetScreenPrivate,
): void {
  let isPrivate = false;
  moneyLock.subscribe(() => {
    const isUnlocked = moneyLock.state() === "unlocked";
    if (isUnlocked === isPrivate) return;
    isPrivate = isUnlocked;
    // An extra: if Android refuses, the lock itself still works.
    void setScreenPrivate(isPrivate).catch(() => undefined);
  });
}
