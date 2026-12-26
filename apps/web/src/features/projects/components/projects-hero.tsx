"use client";

import { AreaHero, HERO_DEPTH_CLASSES } from "@/components/ui/area-hero";
import { Ring } from "@/components/ui/ring-chart";
import { buildRing } from "@/lib/ring-chart";
import { useCountUp } from "@/lib/use-count-up";
import { COLUMN_LABELS, PROJECT_STATUSES } from "../board";
import type { ProjectStatus } from "../types";

const PERCENT = 100;

/** Lighter than the board's colours, which are too dark and too alike on the hero. */
const RING_COLORS: Record<ProjectStatus, string> = {
  PENDING: "var(--color-project-pending)",
  ONGOING: "var(--color-accent-soft)",
  DONE: "var(--color-highlight)",
};

function CountingNumber({ value }: Readonly<{ value: number }>) {
  return <>{useCountUp(value)}</>;
}

interface ProjectsHeroProps {
  counts: Record<ProjectStatus, number>;
  total: number;
}

function StatusDot({ status }: Readonly<{ status: ProjectStatus }>) {
  return (
    <span
      aria-hidden="true"
      className="size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: RING_COLORS[status] }}
    />
  );
}

/**
 * The dark card at the top of Projects: how the projects are split over the columns, as a ring.
 * Its colours are named by cards from tablet width up, and by one line on phones, so that the
 * board still starts in the first screenful there.
 */
export function ProjectsHero({ counts, total }: ProjectsHeroProps) {
  const donePercent = total === 0 ? 0 : Math.round((counts.DONE / total) * PERCENT);
  const { segments } = buildRing(
    PROJECT_STATUSES.map((status) => ({
      key: status,
      label: COLUMN_LABELS[status],
      value: counts[status],
      color: RING_COLORS[status],
    })),
  );

  return (
    <AreaHero label="Projects overview">
      <div className="relative flex items-center justify-between gap-4 transform-3d sm:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3 transform-3d sm:gap-5">
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Projects</h1>
            <p className="text-sm text-white/85">
              {total === 0
                ? "Your board is empty"
                : `${String(counts.DONE)} of ${String(total)} done · ${String(donePercent)}%`}
            </p>
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 transform-3d sm:grid sm:grid-cols-3 sm:gap-2">
            {PROJECT_STATUSES.map((status) => (
              <li key={status} className={`sm:depth-3d ${HERO_DEPTH_CLASSES}`}>
                <div className="flex items-center gap-1.5 sm:flex-col sm:items-start sm:gap-0 sm:rounded-2xl sm:bg-white/10 sm:p-3 sm:ring-1 sm:ring-white/10">
                  <span className="flex items-center gap-1.5 text-sm text-white/85 sm:gap-2">
                    <StatusDot status={status} />
                    {COLUMN_LABELS[status]}
                  </span>
                  <span className="text-sm font-bold sm:font-display sm:text-3xl">
                    <CountingNumber value={counts[status]} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Ring title="Projects by status" segments={segments} className="size-24 sm:size-36">
          <span className="font-display text-xl leading-none font-bold sm:text-3xl">
            <CountingNumber value={total} />
          </span>
          <span className="hidden text-xs text-white/85 sm:block">
            {total === 1 ? "project" : "projects"}
          </span>
        </Ring>
      </div>
    </AreaHero>
  );
}
