"use client";

import { useCountUp } from "@/lib/use-count-up";

interface CountUpProps {
  /** A whole number; steps on the way are rounded. */
  value: number;
  format?: (value: number) => string;
  className?: string;
}

/** A number that counts to its value. While it counts, screen readers get only the final value. */
export function CountUp({ value, format = String, className = "" }: CountUpProps) {
  const shown = useCountUp(value);
  if (shown === value) return <span className={className}>{format(value)}</span>;
  return (
    <span className={className}>
      <span aria-hidden="true">{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
