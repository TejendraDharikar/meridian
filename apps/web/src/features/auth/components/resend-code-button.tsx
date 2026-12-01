"use client";

import { Button } from "@/components/ui/button";
import { useCountdown } from "@/lib/use-countdown";

// Matches the API's one-code-per-minute limit.
const RESEND_COOLDOWN_SECONDS = 60;

interface ResendCodeButtonProps {
  onResend: () => void;
  isPending: boolean;
  /** True once a resend has gone through, to confirm it to the user. */
  wasResent: boolean;
}

/** "Send a new code" with a countdown, so users are not tempted to click repeatedly. */
export function ResendCodeButton({ onResend, isPending, wasResent }: ResendCodeButtonProps) {
  const { secondsLeft, restart } = useCountdown(RESEND_COOLDOWN_SECONDS);
  const isWaiting = secondsLeft > 0;

  const handleClick = () => {
    onResend();
    restart();
  };

  return (
    <div className="flex flex-col items-center gap-2 text-sm">
      <Button variant="secondary" onClick={handleClick} disabled={isWaiting || isPending}>
        {isWaiting ? `Send a new code in ${secondsLeft}s` : "Send a new code"}
      </Button>
      <p role="status" className="min-h-5">
        {wasResent ? "If the email is registered, a new code is on its way." : ""}
      </p>
    </div>
  );
}
