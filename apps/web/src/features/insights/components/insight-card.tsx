import type { ReactNode } from "react";
import { CARD_LIFT_CLASSES } from "@/lib/tilt";

interface InsightCardProps {
  title: string;
  /** The big number. */
  value: ReactNode;
  comparison: string | null;
  /** The chart. */
  children: ReactNode;
}

/** One number for the period, how it compares, and its bars. */
export function InsightCard({ title, value, comparison, children }: InsightCardProps) {
  return (
    <article
      aria-label={title}
      className={`flex min-w-0 flex-col gap-3 rounded-3xl bg-surface p-5 shadow-sm transition-[translate,box-shadow] duration-200 ${CARD_LIFT_CLASSES}`}
    >
      <div>
        <h3 className="text-sm font-semibold text-ink/75">{title}</h3>
        <p className="font-display text-2xl font-bold tabular-nums">{value}</p>
        {/* Always a line high, so cards side by side keep their charts level. */}
        <p className="min-h-5 text-sm text-ink/75">{comparison}</p>
      </div>
      {children}
    </article>
  );
}
