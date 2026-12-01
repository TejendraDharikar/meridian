"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

// The first field you type into: choice buttons (radios, checkboxes) already have a default.
const FIRST_TEXT_FIELD =
  'input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), select, textarea';

interface NewEntryCardProps {
  title: string;
  /** The form; it closes the card itself on save or cancel. */
  children: ReactNode;
}

/**
 * The card a "New …" button opens in place. It puts the cursor in the form's first text field,
 * so on a phone the keyboard opens at once and nobody scrolls to find the form.
 */
export function NewEntryCard({ title, children }: NewEntryCardProps) {
  const headingId = useId();
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    cardRef.current?.querySelector<HTMLElement>(FIRST_TEXT_FIELD)?.focus();
  }, []);

  return (
    <section
      ref={cardRef}
      aria-labelledby={headingId}
      className="rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in sm:p-6"
    >
      <h3 id={headingId} className="mb-4 font-display text-lg font-bold">
        {title}
      </h3>
      {children}
    </section>
  );
}
