"use client";

import { useEffect, useState } from "react";

const ONE_SECOND_MS = 1000;

/**
 * The current time in milliseconds, updated every second. Work elapsed and remaining times out
 * from it instead of counting ticks: phones stop timers while the screen is off.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const update = () => {
      setNow(Date.now());
    };
    const timer = setInterval(update, ONE_SECOND_MS);
    // Catch up at once when the phone wakes up.
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}
