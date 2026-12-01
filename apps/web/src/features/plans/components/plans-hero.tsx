"use client";

import { useCountUp } from "@/lib/use-count-up";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { STATUS_LABELS, STATUS_ORDER } from "../plan-status";
import { STATUS_STYLES } from "../status-styles";
import type { PlanFilter } from "../plan-filter";
import type { PlanStatus } from "../types";

const PERCENT = 100;

interface PlansHeroProps {
  counts: Record<PlanStatus, number>;
  total: number;
  filter: PlanFilter;
  onFilterChange: (filter: PlanFilter) => void;
}

function CountingNumber({ value }: Readonly<{ value: number }>) {
  const shown = useCountUp(value);
  return <>{shown}</>;
}

/**
 * The dark card at the top of Plans: how many plans are done, and a tile per status that also
 * filters the timeline. Pressing the chosen tile again shows every plan.
 */
export function PlansHero({ counts, total, filter, onFilterChange }: PlansHeroProps) {
  const hasDrawn = useHasDrawn();
  const donePercent = total === 0 ? 0 : Math.round((counts.DONE / total) * PERCENT);

  return (
    <section
      aria-label="Plans overview"
      className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-lg dark:ring-1 dark:ring-white/10"
    >
      {/* Soft glow, purely decorative. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-accent/30 blur-3xl dark:opacity-50"
      />
      <div className="relative flex flex-col gap-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Plans</h1>
          <p className="text-sm text-white/85">
            {total === 0
              ? "Nothing planned yet"
              : `${String(counts.DONE)} of ${String(total)} done · ${String(donePercent)}%`}
          </p>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="Plans done"
          aria-valuemin={0}
          aria-valuemax={PERCENT}
          aria-valuenow={donePercent}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent-soft to-highlight transition-[width] duration-1000 ease-out motion-reduce:transition-none"
            style={{ width: `${String(hasDrawn ? donePercent : 0)}%` }}
          />
        </div>
        <div
          role="group"
          aria-label="Filter plans"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {STATUS_ORDER.map((status) => {
            const isActive = filter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isActive}
                // The real count, while the visible number counts up to it.
                aria-label={`${STATUS_LABELS[status]} ${String(counts[status])}`}
                onClick={() => {
                  onFilterChange(isActive ? "ALL" : status);
                }}
                className={`flex flex-col items-start rounded-2xl p-3 text-left ring-1 transition-all duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.97] motion-reduce:transition-none ${
                  isActive
                    ? "bg-white/20 ring-white/60"
                    : "bg-white/5 ring-white/10 hover:bg-white/10"
                }`}
              >
                <span className="flex items-center gap-2 text-sm text-white/85">
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${STATUS_STYLES[status].dot}`}
                  />
                  {STATUS_LABELS[status]}
                </span>
                {/* A real space, so the text reads "Overdue 1" like the name (WCAG 2.5.3). */}{" "}
                <span className="font-display text-3xl font-bold">
                  <CountingNumber value={counts[status]} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
