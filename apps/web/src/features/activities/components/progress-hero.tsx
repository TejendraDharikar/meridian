"use client";

import { AreaHero, HERO_DEPTH_CLASSES } from "@/components/ui/area-hero";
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

const STAT_CLASSES = `depth-3d min-w-0 rounded-2xl bg-white/10 px-4 py-3 sm:max-w-56 sm:flex-1 ${HERO_DEPTH_CLASSES}`;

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
    <AreaHero label="Day progress" className="gap-6 lg:p-8">
      <div className={`depth-3d relative ${HERO_DEPTH_CLASSES}`}>
        <DayNavigator date={date} today={today} onNavigate={onNavigate} />
      </div>
      <ProgressDetails date={date} today={today} />
    </AreaHero>
  );
}
