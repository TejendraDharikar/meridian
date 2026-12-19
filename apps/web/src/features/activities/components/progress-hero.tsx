"use client";

import { LinesSkeleton } from "@/components/ui/skeleton";
import type { CalendarDate } from "@/lib/calendar-date";
import { LoadError } from "@/components/ui/load-error";
import { formatMinutes } from "@/lib/duration";
import { combineDayProgress } from "@/features/today/day-progress";
import { useMetricsLoggedOn } from "@/features/today/use-metrics-logged-on";
import { useDaySummary } from "../api/use-activities";
import { DayNavigator } from "./day-navigator";
import { ProgressRing } from "./progress-ring";

interface ProgressHeroProps {
  date: CalendarDate;
  today: CalendarDate;
  onNavigate: (date: CalendarDate) => void;
}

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
    <div className="flex items-center gap-6">
      <ProgressRing done={progress.done} total={progress.total} label={progress.label} />
      <dl className="flex flex-col gap-3">
        <div>
          <dt className="text-sm text-white/85">Time logged</dt>
          <dd className="font-display text-2xl font-bold">{formatMinutes(minutesLogged)}</dd>
        </div>
        <div>
          <dt className="text-sm text-white/85">Planned</dt>
          <dd className="font-display text-lg font-semibold">{formatMinutes(minutesPlanned)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** The dark card at the top of Today: which day it is and how far through it you are. */
export function ProgressHero({ date, today, onNavigate }: ProgressHeroProps) {
  return (
    <section
      aria-label="Day progress"
      className="flex flex-col gap-6 rounded-3xl bg-hero p-6 text-white shadow-lg dark:ring-1 dark:ring-white/10"
    >
      <DayNavigator date={date} today={today} onNavigate={onNavigate} />
      <ProgressDetails date={date} today={today} />
    </section>
  );
}
