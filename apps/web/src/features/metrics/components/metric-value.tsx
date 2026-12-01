import { metricValueParts } from "../metric-values";

interface MetricValueProps {
  value: number;
  unit: string | null;
  /** Classes for the number; the unit is drawn smaller and lighter after it. */
  className?: string;
}

/** "7.5 hours" or "4 / 5" with the number prominent, so a unit never reads as part of the number. */
export function MetricValue({ value, unit, className = "" }: MetricValueProps) {
  const { number, suffix } = metricValueParts(value, unit);
  return (
    <span className={className}>
      {number}
      {/* A real space, so copied text and screen readers get "7.5 hours", not "7.5hours". */}
      {suffix ? (
        <>
          {" "}
          <span className="text-[0.55em] font-semibold opacity-75">{suffix}</span>
        </>
      ) : null}
    </span>
  );
}
