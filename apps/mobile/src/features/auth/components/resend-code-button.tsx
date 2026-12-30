import { Text } from "react-native";
import { Button } from "@/components/button";
import { useCountdown } from "@/lib/use-countdown";
import { useColors } from "@/lib/theme";

// Matches the API's one-code-per-minute limit.
export const RESEND_COOLDOWN_SECONDS = 60;

interface ResendCodeButtonProps {
  onResend: () => void;
  isPending: boolean;
  /** True once a resend has gone through, to confirm it. */
  wasResent: boolean;
  /** The default does not say whether the address has an account. */
  resentMessage?: string;
}

/** "Send a new code" with a countdown, so people are not tempted to press it repeatedly. */
export function ResendCodeButton({
  onResend,
  isPending,
  wasResent,
  resentMessage = "If the email is registered, a new code is on its way.",
}: ResendCodeButtonProps) {
  const colors = useColors();
  const { secondsLeft, restart } = useCountdown(RESEND_COOLDOWN_SECONDS);
  const isWaiting = secondsLeft > 0;

  return (
    <>
      <Button
        variant="secondary"
        label={isWaiting ? `Send a new code in ${String(secondsLeft)}s` : "Send a new code"}
        isDisabled={isWaiting}
        isPending={isPending}
        onPress={() => {
          onResend();
          restart();
        }}
      />
      {wasResent ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.inkMuted }}>
          {resentMessage}
        </Text>
      ) : null}
    </>
  );
}
