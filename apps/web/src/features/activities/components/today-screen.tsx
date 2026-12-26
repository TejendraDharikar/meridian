"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NewEntryCard } from "@/components/ui/new-entry-card";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { type CalendarDate, isCalendarDate, todayInTimeZone } from "@/lib/calendar-date";
import { WeeklyReview } from "@/features/insights/components/weekly-review";
import { NeedsYouToday } from "@/features/today/components/needs-you-today";
import { dayPath } from "../routes";
import { ActivityForm } from "./activity-form";
import { ActivityList } from "./activity-list";
import { CarryOverNotice } from "./carry-over-notice";
import { QuickAddActivity } from "./quick-add-activity";
import { Routines } from "./routines";
import { ProgressHero } from "./progress-hero";

interface TodayScreenProps {
  /** The `?date=` query value; missing or invalid means today. */
  requestedDate: string | undefined;
}

/**
 * One column, and from `xl` up two under the hero: the day's list, and beside it what else wants
 * attention. The last row takes the spare height, so a long list does not push the side cards apart.
 */
const LAYOUT_CLASSES =
  "flex flex-col gap-6 xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:grid-rows-[auto_auto_1fr] xl:gap-x-8 xl:gap-y-0";

/**
 * Today: the progress hero, then the day's activities with a quick-add field on top. "New
 * activity" opens the full form for minutes and a category up front.
 */
export function TodayScreen({ requestedDate }: TodayScreenProps) {
  const router = useRouter();
  const currentUser = useCurrentUser();
  const [isAdding, setIsAdding] = useState(false);
  const openAdding = () => {
    setIsAdding(true);
  };
  const closeAdding = () => {
    setIsAdding(false);
  };
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;

  const today = todayInTimeZone(currentUser.data.timeZone);
  const date = requestedDate && isCalendarDate(requestedDate) ? requestedDate : today;
  const navigateTo = (next: CalendarDate) => {
    router.push(dayPath(next, today));
  };

  return (
    <div data-wide className={LAYOUT_CLASSES}>
      <div className="xl:col-span-2 xl:mb-6">
        <ProgressHero date={date} today={today} onNavigate={navigateTo} />
      </div>
      {date === today ? (
        <div className="flex flex-col gap-6 *:min-w-0 *:flex-1 empty:hidden md:flex-row xl:col-start-2 xl:mb-6 xl:flex-col">
          <NeedsYouToday today={today} />
          <WeeklyReview today={today} />
        </div>
      ) : null}
      <section
        aria-labelledby="activities-heading"
        className="flex flex-col gap-4 xl:col-start-1 xl:row-span-2 xl:row-start-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <h2 id="activities-heading" className="font-display text-xl font-bold">
            Activities
          </h2>
          {isAdding ? null : (
            <Button variant="secondary" className="px-4 text-sm" onClick={openAdding}>
              New activity
            </Button>
          )}
        </div>
        {isAdding ? (
          <NewEntryCard title="Add an activity">
            {/* key resets the form when the day changes. */}
            <ActivityForm key={date} date={date} onClose={closeAdding} />
          </NewEntryCard>
        ) : (
          // key clears a half-typed title when the day changes.
          <QuickAddActivity key={date} date={date} />
        )}
        {date === today ? <CarryOverNotice today={today} /> : null}
        <ActivityList date={date} today={today} />
      </section>
      <div className="xl:col-start-2">
        <Routines date={date} today={today} />
      </div>
    </div>
  );
}
