import type { ReactNode } from "react";
import { CountUp } from "@/components/ui/count-up";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { formatMinutes } from "@/lib/duration";
import type { GymTrend } from "../types";
import { formatVolume } from "../units";

function Stat({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-white/10 px-2.5 py-3 sm:px-4">
      <dt className="text-xs text-white/85 sm:text-sm">{label}</dt>
      <dd className="font-display text-lg font-bold whitespace-nowrap tabular-nums sm:text-2xl">
        {children}
      </dd>
    </div>
  );
}

/** Weeks in a row with a workout, counting back from this one (or last week, if none yet). */
function weekStreak(weeks: GymTrend["weeks"]): number {
  const newestFirst = [...weeks].reverse();
  const from = newestFirst[0]?.workouts === 0 ? 1 : 0;
  const firstGap = newestFirst.slice(from).findIndex((week) => week.workouts === 0);
  return firstGap === -1 ? newestFirst.length - from : firstGap;
}

function streakText(weeks: GymTrend["weeks"]): string {
  const streak = weekStreak(weeks);
  if (streak < 2) return "Log your sets and watch them grow";
  const isWholeRange = streak >= weeks.length;
  return `${String(streak)}${isWholeRange ? "+" : ""} weeks in a row`;
}

/** The dark card at the top of Gym: this week so far. */
export function GymHero({ trend }: Readonly<{ trend: GymTrend | undefined }>) {
  const thisWeek = trend?.weeks.at(-1);
  return (
    <section
      aria-label="This week in the gym"
      className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-lg dark:ring-1 dark:ring-white/10"
    >
      {/* Soft glow, purely decorative. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-highlight/20 blur-3xl"
      />
      <div className="relative flex flex-col gap-5">
        <div>
          <h1 className="font-display text-3xl font-bold">Gym</h1>
          <p className="text-sm text-white/85">
            {trend ? streakText(trend.weeks) : "This week so far"}
          </p>
        </div>
        {thisWeek ? (
          // Columns follow their content on phones, so "12,346 kg" stays on one line at 360px.
          <dl className="-mx-2 grid grid-cols-[auto_1fr_auto] gap-2 sm:mx-0 sm:grid-cols-3 sm:gap-3">
            <Stat label="Workouts">
              <CountUp value={thisWeek.workouts} />
            </Stat>
            <Stat label="Time">
              <CountUp value={thisWeek.minutes} format={formatMinutes} />
            </Stat>
            <Stat label="Lifted">
              <CountUp value={thisWeek.volumeGrams} format={formatVolume} />
            </Stat>
          </dl>
        ) : (
          <LinesSkeleton label="Loading this week…" lines={2} tone="hero" />
        )}
      </div>
    </section>
  );
}
