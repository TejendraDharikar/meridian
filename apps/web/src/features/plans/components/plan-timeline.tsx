import type { CalendarDate } from "@/lib/calendar-date";
import { computeTimelineWindow, monthTicks, percentOf } from "../timeline";
import type { Plan } from "../types";
import { PlanRow } from "./plan-row";

interface PlanTimelineProps {
  plans: Plan[];
  today: CalendarDate;
  onSetCompleted: (plan: Plan, isCompleted: boolean) => void;
}

/** Month labels across the top and the "Today" pill, aligned with every row's track below. */
function TimelineAxis({
  ticks,
  todayPercent,
}: Readonly<{ ticks: ReturnType<typeof monthTicks>; todayPercent: number }>) {
  return (
    <div aria-hidden="true" className="relative mx-3 h-14 border-b border-ink/10">
      {ticks.map((tick) => (
        <span
          key={tick.date}
          className="absolute bottom-1.5 -translate-x-1/2 text-xs font-semibold tracking-wide text-ink/75 uppercase"
          style={{ left: `${String(tick.percent)}%` }}
        >
          {tick.label}
        </span>
      ))}
      <span
        className="absolute top-6 bottom-0 w-0.5 -translate-x-1/2 bg-highlight"
        style={{ left: `${String(todayPercent)}%` }}
      />
      <span
        className="absolute top-0 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-highlight px-2.5 py-0.5 text-xs font-bold text-hero shadow-sm"
        style={{ left: `${String(todayPercent)}%` }}
      >
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-hero/60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-hero" />
        </span>
        Today
      </span>
    </div>
  );
}

/**
 * Every shown plan on one shared time axis that fits them all and today. Re-keyed on the window so
 * the bars replay their entrance when the filter changes.
 */
export function PlanTimeline({ plans, today, onSetCompleted }: PlanTimelineProps) {
  const window = computeTimelineWindow(plans, today);
  const ticks = monthTicks(window);

  return (
    <div className="rounded-3xl bg-surface p-3 shadow-sm sm:p-4">
      <TimelineAxis ticks={ticks} todayPercent={percentOf(today, window)} />
      <ul
        key={`${window.start}-${window.end}-${String(plans.length)}`}
        className="mt-2 flex flex-col gap-1"
      >
        {plans.map((plan, index) => (
          <PlanRow
            key={plan.id}
            plan={plan}
            index={index}
            today={today}
            window={window}
            ticks={ticks}
            onSetCompleted={onSetCompleted}
          />
        ))}
      </ul>
    </div>
  );
}
