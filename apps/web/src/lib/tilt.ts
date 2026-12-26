import type { PointerEvent } from "react";

const TILT_X = "--tilt-x";
const TILT_Y = "--tilt-y";

/** Lifts a card a little under the mouse. The card brings its own transition, such as `tilt-3d`. */
export const CARD_LIFT_CLASSES = "hover:shadow-lg motion-safe:hover:-translate-y-0.5";
/** Small enough that a card's text stays easy to read. */
export const CARD_TILT_DEGREES = 3;

/** How far a point is from the middle of a length: -1 at the start, 0 in the middle, 1 at the end. */
function offsetFromMiddle(position: number, length: number): number {
  return length === 0 ? 0 : Math.min(1, Math.max(-1, (position / length) * 2 - 1));
}

/**
 * Handlers that lean an element towards the mouse, up to `maxDegrees`. They only set CSS variables,
 * so nothing renders again; the `tilt-3d` utility turns those into movement and leaves it out for
 * reduced motion. Touch is ignored: a finger covers what it would tilt, and is mostly scrolling.
 */
export function tiltTowardsPointer(maxDegrees: number) {
  return {
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType !== "mouse") return;
      const element = event.currentTarget;
      const box = element.getBoundingClientRect();
      const across = offsetFromMiddle(event.clientX - box.left, box.width);
      const down = offsetFromMiddle(event.clientY - box.top, box.height);
      element.style.setProperty(TILT_X, `${(-down * maxDegrees).toFixed(2)}deg`);
      element.style.setProperty(TILT_Y, `${(across * maxDegrees).toFixed(2)}deg`);
    },
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      event.currentTarget.style.removeProperty(TILT_X);
      event.currentTarget.style.removeProperty(TILT_Y);
    },
  };
}
