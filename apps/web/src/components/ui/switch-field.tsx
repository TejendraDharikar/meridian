import { useId, type ReactNode } from "react";

interface SwitchFieldProps {
  label: string;
  hint: string;
  isOn: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
  /** More settings, shown while it is on. */
  children?: ReactNode;
}

/** An on/off setting that takes effect at once. The whole row can be pressed. */
export function SwitchField({
  label,
  hint,
  isOn,
  isDisabled = false,
  onChange,
  children,
}: SwitchFieldProps) {
  const hintId = useId();
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 has-disabled:cursor-not-allowed has-disabled:opacity-60">
        <span className="min-w-0">
          <span className="block font-semibold">{label}</span>
          <span id={hintId} aria-hidden="true" className="block text-sm text-ink/75">
            {hint}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label={label}
          aria-describedby={hintId}
          checked={isOn}
          disabled={isDisabled}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="flex h-7 w-12 shrink-0 items-center rounded-full bg-ink/50 p-1 transition-colors peer-checked:bg-accent peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent motion-reduce:transition-none"
        >
          <span
            className={`size-5 rounded-full bg-surface shadow-sm transition-transform motion-reduce:transition-none ${isOn ? "translate-x-5" : ""}`}
          />
        </span>
      </label>
      {isOn ? children : null}
    </div>
  );
}
