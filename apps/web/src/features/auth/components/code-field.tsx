"use client";

import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent, type Ref } from "react";

export const CODE_LENGTH = 6;
const NON_DIGITS = /\D/g;
const EMPTY_DIGITS: readonly string[] = Array.from({ length: CODE_LENGTH }, () => "");

interface CodeFieldProps {
  /** Called with the digits typed so far, joined; a gap makes it shorter than six. */
  onChange: (code: string) => void;
  onBlur?: () => void;
  error?: string;
  /** Lets the form focus the first box when the code is invalid. */
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * The 6-digit code as six boxes. Typing moves to the next box, Backspace on an empty box moves
 * back, and pasting or autofilling the whole code fills every box. Screen readers hear one group.
 */
export function CodeField({ onChange, onBlur, error, inputRef }: CodeFieldProps) {
  const [digits, setDigits] = useState<readonly string[]>(EMPTY_DIGITS);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const errorId = useId();

  const focusBox = (index: number) => {
    boxes.current[Math.min(Math.max(index, 0), CODE_LENGTH - 1)]?.focus();
  };

  const update = (next: readonly string[]) => {
    setDigits(next);
    onChange(next.join(""));
  };

  /** Writes digits from `start` onwards, so a pasted or autofilled code spreads across boxes. */
  const fillFrom = (start: number, typed: string) => {
    const incoming = typed
      .replace(NON_DIGITS, "")
      .slice(0, CODE_LENGTH - start)
      .split("");
    if (incoming.length === 0) return;
    const next = [...digits];
    incoming.forEach((digit, offset) => (next[start + offset] = digit));
    update(next);
    focusBox(start + incoming.length);
  };

  const clearBox = (index: number) => {
    update(digits.map((digit, i) => (i === index ? "" : digit)));
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && digits[index] === "" && index > 0) {
      event.preventDefault();
      clearBox(index - 1);
      focusBox(index - 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    fillFrom(index, event.clipboardData.getData("text"));
  };

  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold">6-digit code</legend>
      <div className="flex justify-between gap-2">
        {digits.map((digit, index) => (
          <input
            // The boxes never reorder, so the position is a stable key.
            key={index}
            ref={(element) => {
              boxes.current[index] = element;
              if (index === 0) assignRef(inputRef, element);
            }}
            aria-label={`Digit ${index + 1} of ${CODE_LENGTH}`}
            aria-invalid={error ? true : undefined}
            inputMode="numeric"
            // Only the first box asks for autofill; the whole code then spreads via onChange.
            autoComplete={index === 0 ? "one-time-code" : "off"}
            value={digit}
            onFocus={(event) => {
              event.target.select();
            }}
            onChange={(event) => {
              const typed = withoutPreviousDigit(event.target.value, digit);
              if (typed === "") clearBox(index);
              else fillFrom(index, typed);
            }}
            onKeyDown={(event) => {
              handleKeyDown(index, event);
            }}
            onPaste={(event) => {
              handlePaste(index, event);
            }}
            onBlur={onBlur}
            className="h-14 w-full min-w-0 rounded-xl bg-surface text-center font-display text-2xl ring-1 ring-ink/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-invalid:ring-2 aria-invalid:ring-danger"
          />
        ))}
      </div>
      {error ? (
        <p id={errorId} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/**
 * Typing into a box that already holds a digit (when the click did not select it) gives two
 * characters; keep only the new one so it replaces the old digit instead of spilling over.
 */
function withoutPreviousDigit(value: string, previous: string): string {
  return previous !== "" && value.length === 2 ? value.replace(previous, "") : value;
}

function assignRef(ref: Ref<HTMLInputElement> | undefined, element: HTMLInputElement | null) {
  if (typeof ref === "function") ref(element);
  else if (ref) ref.current = element;
}
