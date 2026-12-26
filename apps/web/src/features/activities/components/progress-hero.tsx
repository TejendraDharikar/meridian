"use client";

import { LinesSkeleton } from "@/components/ui/skeleton";
import type { CalendarDate } from "@/lib/calendar-date";
import { LoadError } from "@/components/ui/load-error";
import { formatMinutes } from "@/lib/duration";
import { combineDayProgress } from "@/features/today/day-progress";
import { useMetricsLoggedOn } from "@/features/today/use-metrics-logged-on";
import { useDaySummary } from "../api/use-activities";
import { tiltTowardsPointer } from "@/lib/tilt";
import { DayNavigator } from "./day-navigator";
import { ProgressRing } from "./progress-ring";

interface ProgressHeroProps {
  date: CalendarDate;
  today: CalendarDate;
  onNavigate: (date: CalendarDate) => void;
}

const MAX_TILT_DEGREES = 3;
const STAT_CLASSES =
  "depth-3d min-w-0 motion-safe:group-hover/hero:translate-z-8 rounded-2xl bg-white/10 px-4 py-3 sm:max-w-56 sm:flex-1";

function ProgressDetails({ date, today }: Readonly<{ date: CalendarDate; today: CalendarDate }>) {
  const summary = useDaySummary(date);
  const metrics = useMetricsLoggedOn(date, today);

  if (summary.isPending) {
    return <LinesSkeleton label="Loading progress…" tone="hero" />;
  }
  if (summary.isError) {
    return (
      <LoadError tone="hero" onRetry={() => void summary.refetch()}>
        We could not load this day&apos;s progress.
      </LoadError>
    );
  }

  const { doneCount, totalCount, minutesLogged, minutesPlanned } = summary.data;
  const progress = combineDayProgress({ done: doneCount, total: totalCount }, metrics);
  return (
    <div className="relative flex flex-wrap items-center gap-x-6 transform-3d gap-y-4 sm:gap-x-8">
      <ProgressRing done={progress.done} total={progress.total} label={progress.label} />
      <dl className="flex min-w-0 flex-1 flex-col gap-3 transform-3d sm:flex-row">
        <div className={STAT_CLASSES}>
          <dt className="text-sm text-white/90">Time logged</dt>
          <dd className="font-display text-2xl font-bold">{formatMinutes(minutesLogged)}</dd>
        </div>
        <div className={STAT_CLASSES}>
          <dt className="text-sm text-white/90">Planned</dt>
          <dd className="font-display text-2xl font-bold">{formatMinutes(minutesPlanned)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** The card at the top of Today: which day it is and how far through it you are. */
export function ProgressHero({ date, today, onNavigate }: ProgressHeroProps) {
  return (
    <section
      aria-label="Day progress"
      {...tiltTowardsPointer(MAX_TILT_DEGREES)}
      className="group/hero tilt-3d relative flex flex-col gap-6 rounded-3xl bg-hero-today p-5 text-white shadow-lg sm:p-6 lg:p-8 dark:ring-1 dark:ring-white/10"
    >
      {/* The glow is clipped on its own: clipping the card would flatten its depth. */}
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-3xl">
        <span className="absolute -right-24 -bottom-32 size-80 rounded-full bg-radial from-highlight/12 to-transparent to-70% motion-safe:animate-bloom" />
      </span>
      <div className="depth-3d relative motion-safe:group-hover/hero:translate-z-8">
        <DayNavigator date={date} today={today} onNavigate={onNavigate} />
      </div>
      <ProgressDetails date={date} today={today} />
    </section>
  );
}
