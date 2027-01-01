import { Notice } from "@/components/notice";

const NO_SCREEN_LOCK =
  "This phone has no screen lock. Set a PIN, pattern or fingerprint in the phone's settings first.";

export function NoScreenLockNotice() {
  return <Notice message={NO_SCREEN_LOCK} />;
}
