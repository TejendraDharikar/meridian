import type { ReactNode } from "react";
import { GymIcon, MoneyIcon, PlansIcon } from "@/components/icons";
import type { Area } from "@/components/screens";

/** Heights of the money card's bars, in percent. Made up, like every number in the scene. */
const SAMPLE_BARS = [45, 70, 35, 85, 55, 100, 65] as const;
/** Share of the day ring that is filled, out of `pathLength` 100. */
const SAMPLE_DAY_PROGRESS = 78;

interface SceneCardProps {
  area?: Area;
  /** Where the card floats: its place, its depth (`translate-z-*`) and its entrance delay. */
  className: string;
  children: ReactNode;
}

function SceneCard({ area, className, children }: SceneCardProps) {
  return (
    <div
      data-area={area}
      className={`scene-slab absolute rounded-2xl bg-surface p-4 text-ink motion-safe:animate-fly-in ${className}`}
    >
      {children}
    </div>
  );
}

function CardTitle({ icon, children }: Readonly<{ icon: ReactNode; children: ReactNode }>) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold">
      <span className="text-area">{icon}</span>
      {children}
    </p>
  );
}

function DayRing() {
  return (
    <svg viewBox="0 0 120 120" className="size-32 -rotate-90 drop-shadow-lg">
      <defs>
        <linearGradient id="scene-ring">
          <stop offset="0%" className="[stop-color:var(--color-highlight)]" />
          <stop offset="100%" className="[stop-color:var(--color-accent-soft)]" />
        </linearGradient>
      </defs>
      <circle cx="60" cy="60" r="50" fill="none" strokeWidth="13" className="stroke-white/15" />
      <circle
        cx="60"
        cy="60"
        r="50"
        fill="none"
        strokeWidth="13"
        strokeLinecap="round"
        stroke="url(#scene-ring)"
        pathLength={100}
        strokeDasharray={`${String(SAMPLE_DAY_PROGRESS)} 100`}
      />
    </svg>
  );
}

/**
 * Pieces of Meridian floating at different depths under the sun from the logo. It turns with the
 * mouse (inside a TiltArea) and with scrolling, all in CSS (ADR 0038). Decorative: the page says
 * in text what it shows.
 */
export function LifeScene() {
  return (
    <div
      aria-hidden="true"
      className="perspective-distant pointer-events-none flex justify-center select-none max-sm:-mx-4 max-sm:-my-14 max-sm:translate-x-3 max-sm:scale-[0.66] max-[23.75rem]:scale-[0.54]"
    >
      <div className="scene-turn relative size-[27rem] shrink-0 transform-3d">
        <div className="tilt-3d absolute inset-0 transform-3d">
          <svg viewBox="0 0 400 400" className="absolute inset-0 -translate-z-20">
            <path
              d="M40 330 A170 170 0 0 1 360 330"
              fill="none"
              strokeWidth="26"
              strokeLinecap="round"
              className="stroke-accent-soft/30"
            />
          </svg>
          <span className="scene-sun absolute top-2 left-1/2 -ml-10 size-20 translate-z-10 rounded-full motion-safe:animate-fly-in" />

          <div className="scene-slab absolute top-[29%] left-[24%] flex w-52 translate-z-14 flex-col items-center gap-3 rounded-3xl bg-hero p-5 [--slab:var(--color-hero)] text-white ring-1 ring-white/15 motion-safe:animate-fly-in motion-safe:[animation-delay:120ms]">
            <p className="self-start text-sm font-semibold">Today</p>
            <div className="relative">
              <DayRing />
              <p className="absolute inset-0 grid place-items-center font-display text-3xl font-bold">
                7/9
              </p>
            </div>
          </div>

          <SceneCard
            area="gym"
            className="top-[16%] right-0 w-40 translate-z-28 motion-safe:[animation-delay:260ms]"
          >
            <CardTitle icon={<GymIcon className="size-5" />}>Squat</CardTitle>
            <p className="mt-1 font-display text-2xl font-bold">80 kg</p>
            <p className="text-xs font-semibold text-area">New record</p>
          </SceneCard>

          <SceneCard
            area="money"
            className="bottom-[8%] left-0 w-44 translate-z-32 motion-safe:[animation-delay:380ms]"
          >
            <CardTitle icon={<MoneyIcon className="size-5" />}>This week</CardTitle>
            <div className="mt-3 flex h-16 items-end gap-1.5">
              {SAMPLE_BARS.map((height, index) => (
                <span
                  key={index}
                  style={{ height: `${String(height)}%` }}
                  className="flex-1 rounded-t-sm bg-area"
                />
              ))}
            </div>
          </SceneCard>

          <SceneCard
            area="plans"
            className="right-[2%] bottom-0 w-44 translate-z-20 motion-safe:[animation-delay:500ms]"
          >
            <CardTitle icon={<PlansIcon className="size-5" />}>Plans</CardTitle>
            <span className="mt-3 block h-2.5 w-3/4 rounded-full bg-area" />
            <span className="mt-2 ml-8 block h-2.5 w-1/2 rounded-full bg-highlight" />
            <span className="mt-2 ml-4 block h-2.5 w-2/3 rounded-full bg-accent-soft" />
          </SceneCard>
        </div>
      </div>
    </div>
  );
}
