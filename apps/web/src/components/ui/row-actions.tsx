/** A small text button for row actions; still a 44px tall touch target. */
export const TEXT_BUTTON_CLASSES =
  "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink/80 transition-[background-color,transform] duration-150 hover:bg-ink/5 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";

interface RowActionsProps {
  /** Full names for screen readers, e.g. "Edit Morning run". */
  editLabel: string;
  deleteLabel: string;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}

/**
 * "Edit" and "Delete" as compact text buttons under a row's title, so the title keeps the full
 * width on phones instead of wrapping beside two large buttons.
 */
export function RowActions({
  editLabel,
  deleteLabel,
  onEdit,
  onDelete,
  className = "",
}: RowActionsProps) {
  return (
    <div className={`flex flex-wrap ${className}`}>
      <button type="button" className={TEXT_BUTTON_CLASSES} aria-label={editLabel} onClick={onEdit}>
        Edit
      </button>
      <button
        type="button"
        className={TEXT_BUTTON_CLASSES}
        aria-label={deleteLabel}
        onClick={onDelete}
      >
        Delete
      </button>
    </div>
  );
}
