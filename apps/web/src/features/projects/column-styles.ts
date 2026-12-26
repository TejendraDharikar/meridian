import type { ProjectStatus } from "./types";

interface ColumnStyle {
  /** Dot in the column header and switcher. */
  dot: string;
  /** Coloured strip down the left edge of each card. */
  strip: string;
  /** Soft wash behind the column body. */
  wash: string;
}

export const COLUMN_STYLES: Record<ProjectStatus, ColumnStyle> = {
  PENDING: { dot: "bg-plan-upcoming", strip: "bg-plan-upcoming", wash: "bg-plan-upcoming/5" },
  ONGOING: {
    dot: "bg-plan-ongoing",
    strip: "bg-gradient-to-b from-plan-ongoing to-accent-soft",
    wash: "bg-plan-ongoing/5",
  },
  DONE: { dot: "bg-plan-done", strip: "bg-plan-done", wash: "bg-ink/[0.03]" },
};
