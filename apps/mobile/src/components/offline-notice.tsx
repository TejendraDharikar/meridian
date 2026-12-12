import { Notice } from "@/components/notice";
import { useIsOffline } from "@/lib/connection";

const OFFLINE_MESSAGE = "You're offline. You're seeing what was last loaded on this phone.";

/** Tells the user, while offline, that the screen shows the last loaded data. */
export function OfflineNotice() {
  const isOffline = useIsOffline();
  return isOffline ? <Notice tone="warning" message={OFFLINE_MESSAGE} /> : null;
}
