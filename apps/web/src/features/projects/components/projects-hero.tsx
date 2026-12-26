"use client";

import { AreaHero, HERO_DEPTH_CLASSES } from "@/components/ui/area-hero";
import { useCountUp } from "@/lib/use-count-up";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { COLUMN_LABELS, PROJECT_STATUSES } from "../board";
import { COLUMN_STYLES } from "../column-styles";
import type { ProjectStatus } from "../types";

const PERCENT = 100;

function CountingNumber({ value }: Readonly<{ value: number }>) {
  return <>{useCountUp(value)}</>;
}

interface ProjectsHeroProps {
  counts: Record<ProjectStatus, number>;
  total: number;
}

/**
 * The dark card at the top of Projects: how much is done, plus cards per column from tablet width
 * up. Phones show only the summary so the board starts in the first screenful (column headers
 * carry the counts there).
 */
export function ProjectsHero({ counts, total }: ProjectsHeroProps) {
  const hasDrawn = useHasDrawn();
  const donePercent = total === 0 ? 0 : Math.round((counts.DONE / total) * PERCENT);

  return (
    <AreaHero label="Projects overview">
      <div className="relative flex flex-col gap-4 transform-3d sm:gap-5">
        <div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Projects</h1>
          <p className="text-sm text-white/85">
            {total === 0
              ? "Your board is empty"
              : `${String(counts.DONE)} of ${String(total)} done · ${String(donePercent)}%`}
          </p>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="Projects done"
          aria-valuemin={0}
          aria-valuemax={PERCENT}
          aria-valuenow={donePercent}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-white/60 to-highlight transition-[width] duration-1000 ease-out motion-reduce:transition-none"
            style={{ width: `${String(hasDrawn ? donePercent : 0)}%` }}
          />
        </div>
        <ul className="hidden grid-cols-3 gap-2 transform-3d sm:grid">
          {PROJECT_STATUSES.map((status) => (
            <li key={status} className={`depth-3d ${HERO_DEPTH_CLASSES}`}>
              <div className="flex flex-col items-start rounded-2xl bg-white/10 p-3 ring-1 ring-white/10">
                <span className="flex items-center gap-2 text-sm text-white/85">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 rounded-full ring-2 ring-white/70 ${COLUMN_STYLES[status].dot}`}
                  />
                  {COLUMN_LABELS[status]}
                </span>
                <span className="font-display text-3xl font-bold">
                  <CountingNumber value={counts[status]} />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </AreaHero>
  );
}
