import type { CSSProperties } from "react";

const PIECE_COUNT = 18;
const PIECE_COLORS = ["bg-highlight", "bg-chart-income", "bg-chart-spent", "bg-accent-soft"];
const FULL_TURN = 2 * Math.PI;
const MIN_DISTANCE_PX = 60;
const DISTANCE_STEP_PX = 18;
const DISTANCE_STEPS = 4;
const DELAY_STEP_MS = 25;
const DELAY_STEPS = 5;

/** Where a piece flies: spread evenly around a circle, at a few different distances. */
function pieceStyle(index: number): CSSProperties {
  const angle = (index / PIECE_COUNT) * FULL_TURN;
  const distance = MIN_DISTANCE_PX + (index % DISTANCE_STEPS) * DISTANCE_STEP_PX;
  // Custom properties are not in React's CSSProperties, so they are widened here.
  const direction: Record<`--${string}`, string> = {
    "--confetti-x": `${String(Math.round(Math.cos(angle) * distance))}px`,
    "--confetti-y": `${String(Math.round(Math.sin(angle) * distance))}px`,
  };
  return { ...direction, animationDelay: `${String((index % DELAY_STEPS) * DELAY_STEP_MS)}ms` };
}

/**
 * A short burst of confetti from the middle of its nearest positioned parent. Decorative: say what
 * happened in text next to it. Shows nothing for reduced motion. Change its `key` to play it again.
 */
export function Celebration() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1/2 left-1/2 z-10 motion-reduce:hidden"
    >
      {Array.from({ length: PIECE_COUNT }, (_, index) => (
        <span
          key={index}
          style={pieceStyle(index)}
          className={`absolute h-2.5 w-1.5 rounded-xs animate-confetti ${PIECE_COLORS[index % PIECE_COLORS.length] ?? ""}`}
        />
      ))}
    </span>
  );
}
