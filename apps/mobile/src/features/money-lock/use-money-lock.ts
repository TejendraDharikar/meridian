import { useState, useSyncExternalStore } from "react";
import type { Confirmation } from "@/lib/device-lock";
import { useServices } from "@/lib/services";

export function useMoneyLockState() {
  const { moneyLock } = useServices();
  return useSyncExternalStore(moneyLock.subscribe, moneyLock.state);
}

/** True while amounts must stay hidden. */
export function useIsMoneyLocked(): boolean {
  return useMoneyLockState() === "locked";
}

/** Unlocks Money, or turns its lock on or off. Each answers whether the phone's owner agreed. */
export function useMoneyLockActions() {
  const { moneyLock } = useServices();
  const [hasNoScreenLock, setHasNoScreenLock] = useState(false);

  const isConfirmed = async (question: Promise<Confirmation>) => {
    const confirmation = await question;
    setHasNoScreenLock(confirmation === "noScreenLock");
    return confirmation === "confirmed";
  };

  return {
    /** The phone could not ask, because it has no screen lock. */
    hasNoScreenLock,
    unlock: () => isConfirmed(moneyLock.unlock()),
    setOn: (isOn: boolean) => isConfirmed(moneyLock.setOn(isOn)),
  };
}
