"use client";

import { useState, type ReactNode } from "react";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";

export interface AccountFormProps {
  /** Closes the form and shows `notice` (e.g. "Password changed") in the row. */
  onDone: (notice: string) => void;
  onCancel: () => void;
}

interface AccountRowProps {
  label: string;
  value: ReactNode;
  /** The button's name for screen readers, e.g. "Change password". */
  changeLabel: string;
  renderForm: (props: AccountFormProps) => ReactNode;
}

/** One account detail with a "Change" button that swaps in its form, then confirms the change. */
export function AccountRow({ label, value, changeLabel, renderForm }: AccountRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState("");

  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink/75">{label}</p>
          <p className="font-semibold break-all">{value}</p>
        </div>
        {isEditing ? null : (
          <button
            type="button"
            aria-label={changeLabel}
            className={`${TEXT_BUTTON_CLASSES} -mr-3 shrink-0`}
            onClick={() => {
              setNotice("");
              setIsEditing(true);
            }}
          >
            Change
          </button>
        )}
      </div>
      {isEditing ? (
        <div className="motion-safe:animate-row-in">
          {renderForm({
            onDone: (message) => {
              setIsEditing(false);
              setNotice(message);
            },
            onCancel: () => {
              setIsEditing(false);
            },
          })}
        </div>
      ) : null}
      <p role="status" className="text-sm font-semibold text-accent-strong empty:hidden">
        {notice}
      </p>
    </div>
  );
}
