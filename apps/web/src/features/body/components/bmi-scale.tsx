const SCALE_MIN = 15;
const SCALE_MAX = 40;
const ZONES = [
  { name: "Below", from: SCALE_MIN, to: 18.5, className: "bg-plan-upcoming/50" },
  { name: "Healthy", from: 18.5, to: 25, className: "bg-plan-ongoing" },
  { name: "Above", from: 25, to: 30, className: "bg-highlight" },
  { name: "Well above", from: 30, to: SCALE_MAX, className: "bg-danger/70" },
] as const;

/** Where a BMI sits among the classes. Decorative: the number and its class are in the text. */
export function BmiScale({ bmi }: Readonly<{ bmi: number }>) {
  const shown = Math.min(SCALE_MAX, Math.max(SCALE_MIN, bmi));
  const left = ((shown - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
  return (
    <div aria-hidden="true" className="relative pt-3">
      <span
        className="absolute top-0 size-0 -translate-x-1/2 border-x-6 border-t-8 border-x-transparent border-t-ink motion-safe:animate-pop-in"
        style={{ left: `${String(left)}%` }}
      />
      <div className="flex gap-0.5">
        {ZONES.map(({ name, from, to, className }) => (
          <span
            key={name}
            className="flex min-w-0 flex-col gap-1 text-xs text-ink/75"
            style={{ flexGrow: to - from, flexBasis: 0 }}
          >
            <span className={`h-2.5 rounded-xs ${className}`} />
            <span className="hidden sm:block">{name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
