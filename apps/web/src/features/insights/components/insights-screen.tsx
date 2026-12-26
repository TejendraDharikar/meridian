"use client";

import { useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { type CalendarDate, isCalendarDate, todayInTimeZone } from "@/lib/calendar-date";
import { useInsights } from "../api/use-insights";
import { PERIOD_NOUNS, periodTitle, shiftPeriod, startOfPeriod } from "../periods";
import type { InsightPeriod } from "../types";
import { InsightGrid } from "./insight-grid";

const PERIOD_OPTIONS = [
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
  { value: "YEAR", label: "Year" },
] as const;

type Direction = "back" | "forward";
const ENTRANCE_CLASSES: Record<Direction | "none", string> = {
  none: "motion-safe:animate-rise-in",
  back: "motion-safe:animate-slide-from-left",
  forward: "motion-safe:animate-slide-from-right",
};

const NAV_BUTTON_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/10 px-3 font-semibold text-white hover:bg-white/20 disabled:opacity-40 disabled:hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-highlight";

interface PeriodNavigatorProps {
  period: InsightPeriod;
  start: CalendarDate;
  today: CalendarDate;
  onNavigate: (start: CalendarDate) => void;
}

function PeriodNavigator({ period, start, today, onNavigate }: PeriodNavigatorProps) {
  const noun = PERIOD_NOUNS[period];
  const currentStart = startOfPeriod(period, today);
  const isCurrent = start === currentStart;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 aria-live="polite" className="font-display text-2xl font-bold">
          {periodTitle(period, start, today)}
        </h2>
        <p className="text-sm text-white/85">
          {isCurrent ? `This ${noun} so far` : `Whole ${noun}`}
        </p>
      </div>
      <nav aria-label={`Choose a ${noun}`} className="flex items-center gap-2">
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label={`Previous ${noun}`}
          onClick={() => {
            onNavigate(shiftPeriod(period, start, -1));
          }}
        >
          <span aria-hidden="true">←</span>
        </button>
        {isCurrent ? null : (
          <button
            type="button"
            className={NAV_BUTTON_CLASSES}
            onClick={() => {
              onNavigate(currentStart);
            }}
          >
            This {noun}
          </button>
        )}
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label={`Next ${noun}`}
          disabled={isCurrent}
          onClick={() => {
            onNavigate(shiftPeriod(period, start, 1));
          }}
        >
          <span aria-hidden="true">→</span>
        </button>
      </nav>
    </div>
  );
}

interface InsightsScreenProps {
  /** The `?week=` query value: a day in the week to open on. Missing or invalid means this week. */
  requestedWeek?: string | undefined;
}

function InsightsContent({
  timeZone,
  requestedWeek = "",
}: InsightsScreenProps & Readonly<{ timeZone: string }>) {
  const today = todayInTimeZone(timeZone);
  const firstDay = isCalendarDate(requestedWeek) && requestedWeek <= today ? requestedWeek : today;
  const [period, setPeriod] = useState<InsightPeriod>("WEEK");
  const [start, setStart] = useState<CalendarDate>(() => startOfPeriod("WEEK", firstDay));
  const [direction, setDirection] = useState<Direction | "none">("none");
  const insights = useInsights(period, start);

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Period"
        className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-lg dark:ring-1 dark:ring-white/10"
      >
        {/* Soft glow, purely decorative. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-highlight/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-4">
          <h1 className="font-display text-3xl font-bold">Insights</h1>
          <PeriodNavigator
            period={period}
            start={start}
            today={today}
            onNavigate={(next) => {
              setDirection(next < start ? "back" : "forward");
              setStart(next);
            }}
          />
        </div>
      </section>
      <SegmentedChoice
        legend="Period length"
        isLegendHidden
        name="insight-period"
        options={PERIOD_OPTIONS}
        value={period}
        onChange={(next) => {
          setDirection("none");
          setPeriod(next);
          setStart(startOfPeriod(next, today));
        }}
        width="fill"
      />
      {insights.isPending ? <LinesSkeleton label="Loading insights…" lines={6} /> : null}
      {insights.isError ? (
        <LoadError onRetry={() => void insights.refetch()}>
          We could not load your insights.
        </LoadError>
      ) : null}
      {insights.data ? (
        // Clipped sideways, so cards sliding in never make a phone's page wider. The padding leaves
        // room for their shadows.
        <div className="-mx-4 overflow-x-clip px-4">
          <div
            // Keyed by the loaded period, so its cards slide in when they arrive, not before.
            key={`${insights.data.period} ${insights.data.range.first}`}
            aria-busy={insights.isPlaceholderData}
            className={`transition-opacity duration-200 ${insights.isPlaceholderData ? "opacity-60" : ""} ${ENTRANCE_CLASSES[direction]}`}
          >
            <InsightGrid insights={insights.data} today={today} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Insights: a week, month or year across the whole app, next to the one before. */
export function InsightsScreen({ requestedWeek }: InsightsScreenProps) {
  const currentUser = useCurrentUser();
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;
  return <InsightsContent timeZone={currentUser.data.timeZone} requestedWeek={requestedWeek} />;
}
