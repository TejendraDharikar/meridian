"use client";

import { Button } from "@/components/ui/button";
import { type CalendarDate, addDays } from "@/lib/calendar-date";
import { getProblemMessage } from "@/lib/problem";
import { useDayActivities } from "../api/use-activities";
import { useMoveUnfinished } from "../api/use-activity-mutations";

function unfinishedLabel(count: number): string {
  return count === 1 ? "1 not done yesterday" : `${String(count)} not done yesterday`;
}

/**
 * On today only: yesterday's unfinished activities, with one button to bring them all onto today.
 * Shows nothing when yesterday was finished, still loading or could not load.
 */
export function CarryOverNotice({ today }: Readonly<{ today: CalendarDate }>) {
  const yesterday = addDays(today, -1);
  const activities = useDayActivities(yesterday);
  const moveUnfinished = useMoveUnfinished();
  const unfinished = (activities.data?.items ?? []).filter((activity) => !activity.isDone);
  if (unfinished.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-warning/12 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-sm font-semibold text-warning">
          {unfinishedLabel(unfinished.length)}
          <span className="font-normal">: {unfinished.map((item) => item.title).join(", ")}</span>
        </p>
        <Button
          variant="secondary"
          className="px-4 text-sm"
          isPending={moveUnfinished.isPending}
          pendingLabel="Moving…"
          onClick={() => {
            moveUnfinished.mutate({ body: { fromDate: yesterday, toDate: today } });
          }}
        >
          Move to today
        </Button>
      </div>
      {moveUnfinished.isError ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {getProblemMessage(moveUnfinished.error, "Could not move them. Please try again.")}
        </p>
      ) : null}
    </div>
  );
}
