"use client";

interface SegmentedChoiceProps<Value extends string> {
  /** The visible group name, e.g. "Type". */
  legend: string;
  /** Radio group name; must be unique on the page. */
  name: string;
  options: readonly { value: Value; label: string }[];
  value: Value;
  onChange: (value: Value) => void;
  /** Hide the legend visually but keep it for screen readers. */
  isLegendHidden?: boolean;
  /** "fill" stretches equal choices across a phone screen; "fit" keeps the pill to its content. */
  width?: "fit" | "fill";
}

const PILL_WIDTH_CLASSES = {
  fit: "flex flex-wrap self-start",
  fill: "grid auto-cols-auto grid-flow-col sm:w-fit sm:auto-cols-fr",
} as const;

/**
 * A pill of mutually exclusive choices, built on real radios so arrow keys and screen readers work
 * without extra code.
 */
export function SegmentedChoice<Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  isLegendHidden = false,
  width = "fit",
}: SegmentedChoiceProps<Value>) {
  return (
    <fieldset className="flex flex-col">
      <legend className={isLegendHidden ? "sr-only" : "mb-3 text-sm font-semibold"}>
        {legend}
      </legend>
      <div
        className={`gap-1 rounded-full bg-background p-1 ring-1 ring-ink/10 ${PILL_WIDTH_CLASSES[width]}`}
      >
        {options.map((option) => (
          <label
            key={option.value}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 font-semibold whitespace-nowrap max-[23.75rem]:px-2 max-[23.75rem]:text-sm sm:px-5 transition-colors has-checked:bg-ink has-checked:text-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => {
                onChange(option.value);
              }}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
