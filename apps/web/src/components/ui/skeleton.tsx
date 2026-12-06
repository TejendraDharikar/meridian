"use client";

import { useIsRestoring } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useIsOffline } from "@/lib/use-is-offline";

type Tone = "surface" | "hero";

const BAR_TONES: Record<Tone, string> = {
  surface: "bg-ink/10",
  hero: "bg-white/15",
};

/** One grey placeholder shape. It pulses gently, and stays still for reduced motion. */
export function SkeletonBar({
  className = "",
  tone = "surface",
}: Readonly<{ className?: string; tone?: Tone }>) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-full motion-safe:animate-pulse ${BAR_TONES[tone]} ${className}`}
    />
  );
}

/**
 * Placeholder shapes for something that is loading. Screen readers hear `label` once (a status
 * message), not the shapes. Offline, once saved data is restored, anything still loading has no
 * copy on the device and cannot arrive, so it says so instead of pulsing forever (ADR 0025).
 */
export function Loading({
  label,
  children,
  className = "",
}: Readonly<{ label: string; children: ReactNode; className?: string }>) {
  const isOffline = useIsOffline();
  const isRestoring = useIsRestoring();
  if (isOffline && !isRestoring) {
    return (
      <p role="status" className={`text-sm opacity-75 ${className}`}>
        Not saved on this device yet. It loads when you&apos;re back online.
      </p>
    );
  }
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Card-shaped rows, for lists of activities, transactions, plans, projects and metrics. */
export function ListSkeleton({ label, rows = 3 }: Readonly<{ label: string; rows?: number }>) {
  return (
    <Loading label={label} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, row) => (
        <div
          // Placeholder rows never reorder.
          key={row}
          className="flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-sm"
        >
          <SkeletonBar className="size-8 shrink-0 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <SkeletonBar className="h-3.5 w-2/5" />
            <SkeletonBar className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </Loading>
  );
}

/** Lines of text-shaped bars, for loading inside a card (light or the dark hero). */
export function LinesSkeleton({
  label,
  lines = 3,
  tone = "surface",
}: Readonly<{ label: string; lines?: number; tone?: Tone }>) {
  const widths = ["w-3/5", "w-2/5", "w-1/2", "w-1/3"];
  return (
    <Loading label={label} className="flex flex-col gap-3">
      {Array.from({ length: lines }, (_, line) => (
        <SkeletonBar
          key={line}
          tone={tone}
          className={`h-4 ${widths[line % widths.length] ?? "w-1/2"}`}
        />
      ))}
    </Loading>
  );
}
