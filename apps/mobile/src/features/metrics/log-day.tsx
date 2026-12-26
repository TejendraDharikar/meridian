import { Notice } from "@/components/notice";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { LogValue } from "./log-value";
import type { Metric } from "./types";
import { useSaveEntry } from "./use-entry-writes";

const SAVE_FAILED = "Could not save that value. Please try again.";

interface LogDayProps {
  metric: Metric;
  /** The day being logged. */
  day: CalendarDate;
  today: CalendarDate;
}

/** The field that logs a metric's value for one day, and what went wrong if saving fails. */
export function LogDay({ metric, day, today }: Readonly<LogDayProps>) {
  const saveEntry = useSaveEntry(metric.id);
  return (
    <>
      <LogValue
        // A new field per day, so a half-typed value never lands on another day.
        key={day}
        metric={metric}
        day={day}
        today={today}
        isSaving={saveEntry.isPending}
        onSave={(value, callbacks) => {
          saveEntry.save(day, value, callbacks);
        }}
      />
      {saveEntry.isError ? (
        <Notice message={requestErrorMessage(saveEntry.error, SAVE_FAILED)} />
      ) : null}
    </>
  );
}
