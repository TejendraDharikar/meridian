import * as LocalAuthentication from "expo-local-authentication";

/** "noScreenLock" means the phone has nothing to check: no PIN, pattern, password or fingerprint. */
export type Confirmation = "confirmed" | "refused" | "noScreenLock";

/** The phone's own fingerprint, face or screen lock, behind an interface so tests can pass a fake. */
export interface DeviceLock {
  /** Asks whoever holds the phone to prove it is theirs. `reason` is the question's title. */
  confirm: (reason: string) => Promise<Confirmation>;
}

export function createDeviceLock(): DeviceLock {
  return {
    async confirm(reason) {
      const level = await LocalAuthentication.getEnrolledLevelAsync();
      if (level === LocalAuthentication.SecurityLevel.NONE) return "noScreenLock";
      // Falls back to the PIN, pattern or password by itself.
      const answer = await LocalAuthentication.authenticateAsync({ promptMessage: reason });
      return answer.success ? "confirmed" : "refused";
    },
  };
}
