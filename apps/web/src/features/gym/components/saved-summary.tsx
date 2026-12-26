import { Celebration } from "@/components/ui/celebration";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import type { NewRecord } from "../records";

interface SavedSummaryProps {
  records: readonly NewRecord[];
  onClose: () => void;
}

/** Shown after a new workout is saved, with confetti when it beat a record. */
export function SavedSummary({ records, onClose }: SavedSummaryProps) {
  return (
    <section
      role="status"
      className="relative flex flex-col gap-2 rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in"
    >
      <p className="font-display text-xl font-bold">
        {records.length > 0 ? "New records!" : "Workout saved. Well done!"}
      </p>
      {records.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {records.map((record) => (
            <li
              key={record.exerciseName}
              className="rounded-full bg-highlight px-4 py-1.5 font-semibold text-hero motion-safe:animate-pop-in"
            >
              {record.exerciseName}: {record.value}
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className={`${TEXT_BUTTON_CLASSES} self-start`} onClick={onClose}>
        Close
      </button>
      {records.length > 0 ? <Celebration /> : null}
    </section>
  );
}
