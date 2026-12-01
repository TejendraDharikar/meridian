import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { Button } from "./button";

interface DeleteConfirmationProps {
  /** Names the group for screen readers, e.g. "Delete Morning run?". */
  label: string;
  /** The visible question. */
  children: ReactNode;
  isPending: boolean;
  /** A message to show when the delete failed. */
  errorMessage?: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

const BUTTON_CLASSES = "px-4 text-sm";
// Matches --animate-row-out in globals.css.
const LEAVE_MS = 200;

/** The inline "Delete …? / Keep it" step every list row shows before deleting. */
export function DeleteConfirmation({
  label,
  children,
  isPending,
  errorMessage,
  onConfirm,
  onCancel,
}: DeleteConfirmationProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [isLeaving, setIsLeaving] = useState(false);
  const leaveTimer = useRef<number | undefined>(undefined);
  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  // The row slides away, then the delete is sent. A retry after an error, or reduced motion,
  // deletes at once.
  const confirm = () => {
    if (prefersReducedMotion || errorMessage) {
      onConfirm();
      return;
    }
    setIsLeaving(true);
    leaveTimer.current = window.setTimeout(onConfirm, LEAVE_MS);
  };
  // A failed delete brings the row back so the error can be read.
  const isHidden = isLeaving && !errorMessage;

  return (
    <div
      role="group"
      aria-label={label}
      className={`flex flex-col gap-2 ${isHidden ? "motion-safe:animate-row-out" : ""}`}
    >
      <p className="font-semibold">{children}</p>
      {errorMessage ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {errorMessage}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          variant="danger"
          className={BUTTON_CLASSES}
          isPending={isPending}
          pendingLabel="Deleting…"
          onClick={confirm}
        >
          Delete
        </Button>
        <Button variant="secondary" className={BUTTON_CLASSES} onClick={onCancel}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
