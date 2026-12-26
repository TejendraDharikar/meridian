import { useEffect, useState } from "react";

const ONE_SECOND_MS = 1000;

/** The time in milliseconds, updated every second while the component is on screen. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, ONE_SECOND_MS);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return now;
}
