"use client";

import { useCallback, useEffect, useState } from "react";

const ONE_SECOND_MS = 1000;

/** Seconds left on a countdown, plus a way to start it again. Used for "resend code" buttons. */
export function useCountdown(initialSeconds: number) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      setSecondsLeft((seconds) => seconds - 1);
    }, ONE_SECOND_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [secondsLeft]);

  const restart = useCallback(() => {
    setSecondsLeft(initialSeconds);
  }, [initialSeconds]);

  return { secondsLeft, restart };
}
