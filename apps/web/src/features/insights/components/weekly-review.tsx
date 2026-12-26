"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { InsightsIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { CalendarDate } from "@/lib/calendar-date";
import {
  CLOSED_REVIEW_STORAGE_KEY,
  readDeviceValue,
  subscribeToDeviceStorage,
  writeDeviceValue,
} from "@/lib/device-storage";
import { useInsights } from "../api/use-insights";
import { periodTitle } from "../periods";
import { insightsWeekPath } from "../routes";
import { reviewedWeek, reviewSentences } from "../weekly-review";

/** True once this week's review was closed in this browser. Another week's shows again. */
function useIsClosed(week: CalendarDate): boolean {
  const readIsClosed = () => {
    const saved = readDeviceValue(CLOSED_REVIEW_STORAGE_KEY);
    return typeof saved === "object" && saved !== null && "week" in saved && saved.week === week;
  };
  // Closed on the server, so the card never flashes up before the browser is read.
  return useSyncExternalStore(subscribeToDeviceStorage, readIsClosed, () => true);
}

interface ReviewCardProps {
  week: CalendarDate;
  today: CalendarDate;
}

function ReviewCard({ week, today }: ReviewCardProps) {
  const insights = useInsights("WEEK", week);
  // An extra, so it stays away while loading and when it cannot load.
  const sentences = insights.data ? reviewSentences(insights.data) : [];
  if (sentences.length === 0) return null;

  return (
    <section
      aria-labelledby="weekly-review-heading"
      data-area="insights"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in sm:p-6"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-area/14 text-area">
          <InsightsIcon />
        </span>
        <div>
          <h2 id="weekly-review-heading" className="font-display text-xl font-bold">
            Your week
          </h2>
          <p className="text-sm text-ink/75">{periodTitle("WEEK", week, today)}</p>
        </div>
      </div>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-area">
        {sentences.map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link
          href={insightsWeekPath(week)}
          className="inline-flex min-h-11 items-center font-semibold text-area underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          See the charts
        </Link>
        <Button
          variant="secondary"
          className="px-4 text-sm"
          aria-label="Close your week"
          onClick={() => {
            writeDeviceValue(CLOSED_REVIEW_STORAGE_KEY, { week });
          }}
        >
          Close
        </Button>
      </div>
    </section>
  );
}

function OpenReview(props: ReviewCardProps) {
  return useIsClosed(props.week) ? null : <ReviewCard {...props} />;
}

/** Last week in a few sentences, from Monday to Wednesday until it is closed (ADR 0037). */
export function WeeklyReview({ today }: Readonly<{ today: CalendarDate }>) {
  const week = reviewedWeek(today);
  return week === null ? null : <OpenReview week={week} today={today} />;
}
