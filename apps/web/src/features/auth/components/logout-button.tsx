"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { WarningNote } from "@/components/ui/warning-note";
import { countDeviceDrafts } from "@/lib/device-drafts";
import { useWaitingSaveCount } from "@/features/offline/use-waiting-saves";
import { useLogout } from "../api/use-auth-mutations";
import { LOGIN_PATH } from "../routes";

/**
 * Ends the session and goes to login, even if the API call fails (the cookies are gone either
 * way). Logging out deletes this device's saved data, including changes still waiting to be sent
 * (ADR 0025), so it asks first when there are any.
 */
export function LogoutButton({ className }: Readonly<{ className?: string }>) {
  const router = useRouter();
  const logout = useLogout();
  const waitingCount = useWaitingSaveCount();
  // Counted when "Log out" is pressed; drafts, such as a workout in progress, are not sent yet.
  const [draftCount, setDraftCount] = useState(0);
  const unsentCount = waitingCount + draftCount;
  const [isConfirming, setIsConfirming] = useState(false);

  const logOut = () => {
    logout.mutate(
      {},
      {
        onSettled: () => {
          router.replace(LOGIN_PATH);
        },
      },
    );
  };

  if (isConfirming && unsentCount > 0) {
    return (
      <div className="flex flex-col gap-3">
        <WarningNote>
          {unsentCount === 1
            ? "1 change hasn't been sent yet."
            : `${unsentCount} changes haven't been sent yet.`}{" "}
          Logging out deletes {unsentCount === 1 ? "it" : "them"} from this device.
        </WarningNote>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            onClick={logOut}
            isPending={logout.isPending}
            pendingLabel="Logging out…"
          >
            Log out anyway
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setIsConfirming(false);
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Button
      variant="danger"
      className={className}
      onClick={() => {
        const drafts = countDeviceDrafts();
        setDraftCount(drafts);
        if (waitingCount + drafts > 0) setIsConfirming(true);
        else logOut();
      }}
      isPending={logout.isPending}
      pendingLabel="Logging out…"
    >
      Log out
    </Button>
  );
}
