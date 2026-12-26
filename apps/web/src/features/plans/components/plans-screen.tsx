"use client";

import { ListSkeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadError } from "@/components/ui/load-error";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { type CalendarDate, todayInTimeZone } from "@/lib/calendar-date";
import { usePlans } from "../api/use-plans";
import { useCompletePlan } from "../api/use-plan-mutations";
import { STATUS_LABELS } from "../plan-status";
import type { Plan, PlanStatus } from "../types";
import { PlanForm } from "./plan-form";
import { PlansHero } from "./plans-hero";
import type { PlanFilter } from "../plan-filter";
import { PlanTimeline } from "./plan-timeline";

function countByStatus(plans: Plan[]): Record<PlanStatus, number> {
  const counts: Record<PlanStatus, number> = { IN_PROGRESS: 0, UPCOMING: 0, OVERDUE: 0, DONE: 0 };
  for (const plan of plans) counts[plan.status] += 1;
  return counts;
}

function emptyMessageFor(filter: PlanFilter): string {
  return filter === "ALL"
    ? "No plans yet. Add a goal with a start and end date to see it on the timeline."
    : `No ${STATUS_LABELS[filter].toLowerCase()} plans.`;
}

function NewPlanCard({ today, onClose }: Readonly<{ today: CalendarDate; onClose: () => void }>) {
  return (
    <section
      aria-labelledby="new-plan-heading"
      className="rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in"
    >
      <h2 id="new-plan-heading" className="mb-4 font-display text-xl font-bold">
        New plan
      </h2>
      <PlanForm today={today} onClose={onClose} />
    </section>
  );
}

/** Plans: an overview, status filters and every plan on a shared timeline with a today marker. */
export function PlansScreen() {
  const currentUser = useCurrentUser();
  const plansQuery = usePlans();
  const [filter, setFilter] = useState<PlanFilter>("ALL");
  const [isAdding, setIsAdding] = useState(false);
  const today = todayInTimeZone(currentUser.data?.timeZone ?? "UTC");
  const completePlan = useCompletePlan(today);
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;

  const plans = plansQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const counts = countByStatus(plans);
  const shown = filter === "ALL" ? plans : plans.filter((plan) => plan.status === filter);
  const onSetCompleted = (plan: Plan, isCompleted: boolean) => {
    void completePlan.setCompleted(plan, isCompleted);
  };

  return (
    <div data-area="plans" className="flex flex-col gap-6">
      <PlansHero counts={counts} total={plans.length} filter={filter} onFilterChange={setFilter} />
      {isAdding ? (
        <NewPlanCard
          today={today}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : null}
      <section aria-labelledby="timeline-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="timeline-heading" className="font-display text-xl font-bold">
            Timeline
          </h2>
          {isAdding ? null : (
            <Button
              onClick={() => {
                setIsAdding(true);
              }}
            >
              New plan
            </Button>
          )}
        </div>
        {filter === "ALL" ? null : (
          <p className="flex flex-wrap items-center gap-x-2 text-sm" role="status">
            Showing {STATUS_LABELS[filter].toLowerCase()} plans only.
            <button
              type="button"
              onClick={() => {
                setFilter("ALL");
              }}
              className="inline-flex min-h-11 items-center rounded-full px-2 font-semibold text-accent-strong underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Show all
            </button>
          </p>
        )}
        {completePlan.isError ? (
          <FormAlert>
            We could not save that change. It has been undone, so please try again.
          </FormAlert>
        ) : null}
        {plansQuery.isPending ? (
          <ListSkeleton label="Loading plans…" />
        ) : !plansQuery.data ? (
          <LoadError onRetry={() => void plansQuery.refetch()}>
            We could not load your plans.
          </LoadError>
        ) : shown.length === 0 ? (
          <p className="rounded-3xl bg-surface p-6 text-center shadow-sm">
            {emptyMessageFor(filter)}
          </p>
        ) : (
          <PlanTimeline plans={shown} today={today} onSetCompleted={onSetCompleted} />
        )}
        {plansQuery.hasNextPage ? (
          <Button
            variant="secondary"
            className="self-center"
            isPending={plansQuery.isFetchingNextPage}
            pendingLabel="Loading…"
            onClick={() => void plansQuery.fetchNextPage()}
          >
            Load more plans
          </Button>
        ) : null}
      </section>
    </div>
  );
}
