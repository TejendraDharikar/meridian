import type { PlanStatus } from "./types";

interface StatusStyle {
  /** Filled part of the timeline bar. */
  bar: string;
  /** Unfilled rest of an in-progress bar (the days still ahead). */
  track: string;
  badge: string;
  dot: string;
}

/** One look per status, shared by the badges, legend dots and timeline bars. */
export const STATUS_STYLES: Record<PlanStatus, StatusStyle> = {
  IN_PROGRESS: {
    bar: "bg-gradient-to-r from-accent to-accent-soft",
    track: "bg-accent/20",
    badge: "bg-accent/10 text-accent-strong",
    dot: "bg-accent",
  },
  UPCOMING: {
    bar: "bg-gradient-to-r from-plan-upcoming to-plan-upcoming-soft",
    track: "bg-plan-upcoming/20",
    badge: "bg-plan-upcoming/10 text-plan-upcoming",
    dot: "bg-plan-upcoming",
  },
  OVERDUE: {
    bar: "bg-gradient-to-r from-highlight to-danger",
    track: "bg-danger/20",
    badge: "bg-danger/10 text-danger",
    dot: "bg-danger",
  },
  DONE: {
    bar: "bg-gradient-to-r from-plan-done to-plan-done/60",
    track: "bg-plan-done/20",
    badge: "bg-ink/10 text-ink",
    dot: "bg-plan-done",
  },
};
