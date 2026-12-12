"use client";

import { ListSkeleton } from "@/components/ui/skeleton";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadError } from "@/components/ui/load-error";
import { useCategories } from "@/features/categories/api/use-categories";
import type { Category } from "@/features/categories/types";
import type { CalendarDate } from "@/lib/calendar-date";
import { useDayActivities, useWaitingActivityIds } from "../api/use-activities";
import { useTickActivity } from "../api/use-activity-mutations";
import { ActivityItem } from "./activity-item";

function useActivityCategoriesById(): Map<string, Category> {
  const categories = useCategories("ACTIVITY");
  return new Map((categories.data?.items ?? []).map((category) => [category.id, category]));
}

/** The chosen day's activities, with loading, empty and error states. */
export function ActivityList({
  date,
  today,
}: Readonly<{ date: CalendarDate; today: CalendarDate }>) {
  const activities = useDayActivities(date);
  const categoriesById = useActivityCategoriesById();
  const tickActivity = useTickActivity();
  const waitingIds = useWaitingActivityIds();

  if (activities.isPending) {
    return <ListSkeleton label="Loading activities…" />;
  }

  if (activities.isError) {
    return (
      <LoadError onRetry={() => void activities.refetch()}>
        We could not load your activities.
      </LoadError>
    );
  }

  if (activities.data.items.length === 0) {
    return (
      <p className="rounded-2xl bg-surface p-6 text-center shadow-sm">
        Nothing planned for this day yet. Type one above and press Enter.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {tickActivity.isError ? (
        <FormAlert>We could not save that tick. It has been undone, so please try again.</FormAlert>
      ) : null}
      <ul className="flex flex-col gap-3">
        {activities.data.items.map((activity) => (
          <ActivityItem
            key={activity.id}
            activity={activity}
            category={activity.categoryId ? categoriesById.get(activity.categoryId) : undefined}
            today={today}
            isWaiting={waitingIds.has(activity.id)}
            onTick={tickActivity.tick}
          />
        ))}
      </ul>
    </div>
  );
}
