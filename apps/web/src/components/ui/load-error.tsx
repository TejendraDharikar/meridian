import type { ReactNode } from "react";
import { Button } from "./button";
import { FormAlert } from "./form-alert";

type LoadErrorTone = "surface" | "hero";

interface LoadErrorProps {
  /** What failed to load, e.g. "We could not load your plans." */
  children: ReactNode;
  onRetry: () => void;
  /** "hero" for the dark cards at the top of each screen. */
  tone?: LoadErrorTone;
}

const RETRY_HINT = "Check your connection and try again.";

/** The message and "Try again" button every screen shows when something fails to load. */
export function LoadError({ children, onRetry, tone = "surface" }: LoadErrorProps) {
  if (tone === "hero") {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-white/85">
          {children} {RETRY_HINT}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 font-semibold text-white ring-1 ring-white/20 transition-colors hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-soft"
        >
          Try again
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <FormAlert>
        {children} {RETRY_HINT}
      </FormAlert>
      <Button variant="secondary" className="self-start" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
