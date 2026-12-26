"use client";

import type { ReactNode } from "react";
import { tiltTowardsPointer } from "@/lib/tilt";

interface TiltAreaProps {
  maxDegrees: number;
  className?: string;
  children: ReactNode;
}

/**
 * Follows the mouse for whatever inside it (or itself) has the `tilt-3d` utility. For pages that
 * render on the server; client components can spread `tiltTowardsPointer` themselves.
 */
export function TiltArea({ maxDegrees, className, children }: TiltAreaProps) {
  return (
    <div className={className} {...tiltTowardsPointer(maxDegrees)}>
      {children}
    </div>
  );
}
