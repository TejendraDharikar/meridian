import type { ReactNode } from "react";

interface SectionHeaderProps {
  /** The heading's id, which the section points to with aria-labelledby. */
  id: string;
  title: string;
  /** The section's own add button, on the right; every section puts it in the same place. */
  action?: ReactNode;
}

/** A Money section's title with its add action beside it. */
export function SectionHeader({ id, title, action }: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h2 id={id} className="font-display text-xl font-bold">
        {title}
      </h2>
      {action}
    </div>
  );
}

/** Classes for the small secondary button a section header carries. */
export const SECTION_ACTION_CLASSES = "px-4 text-sm";
