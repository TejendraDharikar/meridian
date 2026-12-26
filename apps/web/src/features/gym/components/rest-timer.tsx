"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { useNow } from "@/lib/use-now";
import type { ChangeDraft } from "../use-workout-draft";
import type { WorkoutDraft } from "../workout-draft";

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const REST_CHOICES = [60, 90, 120, 180] as const;
const VIBRATION_MS = 300;

/** 75 → "1:15". */
function formatClock(seconds: number): string {
  const rest = String(seconds % SECONDS_PER_MINUTE).padStart(2, "0");
  return `${String(Math.floor(seconds / SECONDS_PER_MINUTE))}:${rest}`;
}

interface RestTimerProps {
  draft: WorkoutDraft;
  onChange: ChangeDraft;
}

function RestCountdown({ endsAt, seconds, onSkip }: RestCountdownProps) {
  const secondsLeft = Math.max(0, Math.ceil((endsAt - useNow()) / MS_PER_SECOND));
  const isOver = secondsLeft === 0;

  useEffect(() => {
    // Missing on iPhones and desktops, where the message is enough.
    if (isOver && "vibrate" in navigator) navigator.vibrate(VIBRATION_MS);
  }, [isOver]);

  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold tabular-nums">
          {/* Announced once, when the rest is over; not every second. */}
          <span role="status">{isOver ? "Rest over. Next set!" : ""}</span>
          {isOver ? null : <span role="timer">Rest {formatClock(secondsLeft)}</span>}
        </p>
        <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full origin-left rounded-full bg-highlight transition-transform duration-1000 ease-linear motion-reduce:transition-none"
            style={{ transform: `scaleX(${String(Math.min(1, secondsLeft / seconds))})` }}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={onSkip}
        className="min-h-11 rounded-full bg-white/10 px-4 font-semibold hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-highlight"
      >
        {isOver ? "Close" : "Skip rest"}
      </button>
    </div>
  );
}

interface RestCountdownProps {
  endsAt: number;
  seconds: number;
  onSkip: () => void;
}

/** How long to rest, and while resting a countdown that stays in view above the phone's tabs. */
export function RestTimer({ draft, onChange }: RestTimerProps) {
  return (
    <>
      <div
        role="group"
        aria-label="Rest between sets"
        className="flex flex-wrap items-center gap-1"
      >
        <span className="mr-1 text-sm font-semibold">Rest</span>
        {REST_CHOICES.map((seconds) => (
          <button
            key={seconds}
            type="button"
            aria-pressed={draft.restSeconds === seconds}
            className={`${TEXT_BUTTON_CLASSES} aria-pressed:bg-ink aria-pressed:text-surface`}
            onClick={() => {
              onChange((current) => ({ ...current, restSeconds: seconds }));
            }}
          >
            {formatClock(seconds)}
          </button>
        ))}
      </div>
      {/* In the body, because an animated card would otherwise hold a "fixed" child inside itself. */}
      {draft.restEndsAt === null
        ? null
        : createPortal(
            <div className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl rounded-2xl bg-hero p-4 text-white shadow-lg ring-1 ring-white/10 motion-safe:animate-rise-in sm:bottom-6">
              <RestCountdown
                // A new rest starts a new countdown, so it vibrates again at the end.
                key={draft.restEndsAt}
                endsAt={draft.restEndsAt}
                seconds={draft.restSeconds}
                onSkip={() => {
                  onChange((current) => ({ ...current, restEndsAt: null }));
                }}
              />
            </div>,
            document.body,
          )}
    </>
  );
}
