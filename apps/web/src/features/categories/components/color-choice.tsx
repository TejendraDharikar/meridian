"use client";

import { CATEGORY_COLORS, isSameColor } from "../category-colors";

interface ColorChoiceProps {
  value: string;
  onChange: (color: string) => void;
}

const SWATCH_CLASSES =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";

/**
 * Colour swatches as radios named for screen readers. A colour outside the set (from before it
 * existed) stays offered as "Current colour", so saving a rename never changes it silently.
 */
export function ColorChoice({ value, onChange }: ColorChoiceProps) {
  const isCustom = !CATEGORY_COLORS.some((color) => isSameColor(color.value, value));
  const options = isCustom
    ? [{ value, name: "Current colour" }, ...CATEGORY_COLORS]
    : CATEGORY_COLORS;

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 text-sm font-semibold">Colour</legend>
      <div className="flex flex-wrap gap-1">
        {options.map((color) => {
          const isChecked = isSameColor(color.value, value);
          return (
            <label key={color.value} className={SWATCH_CLASSES}>
              <input
                type="radio"
                name="color"
                value={color.value}
                checked={isChecked}
                aria-label={color.name}
                onChange={() => {
                  onChange(color.value);
                }}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`size-8 rounded-full ${isChecked ? "ring-3 ring-ink ring-offset-2 ring-offset-surface" : ""}`}
                style={{ backgroundColor: color.value }}
              />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
