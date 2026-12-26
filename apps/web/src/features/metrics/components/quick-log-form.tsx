"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import type { CalendarDate } from "@/lib/calendar-date";
import { useSaveEntry } from "../api/use-metric-mutations";
import { parseMetricValue } from "../metric-values";
import { entryValueSchema, type EntryValueValues } from "../schemas";
import type { Metric } from "../types";

/** Logs today's value in one step. The card updates before the server answers. */
export function QuickLogForm({
  metric,
  today,
  onSaved,
}: Readonly<{ metric: Metric; today: CalendarDate; onSaved?: (value: number) => void }>) {
  const saveEntry = useSaveEntry(metric.id, today);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EntryValueValues>({
    resolver: zodResolver(entryValueSchema),
    defaultValues: { value: "" },
  });

  const onSubmit = handleSubmit(async ({ value }) => {
    const parsed = parseMetricValue(value);
    if (parsed === null) return;
    reset();
    if (await saveEntry.save(today, parsed)) onSaved?.(parsed);
  });

  return (
    <form
      aria-label={`Log today's ${metric.name}`}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-2"
    >
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            label={`Today's ${metric.name}`}
            type="number"
            inputMode="decimal"
            step="any"
            placeholder={metric.unit ?? "Value"}
            error={errors.value?.message}
            {...register("value")}
          />
        </div>
        {/* Errors render under the field, so keep the button level with the input. */}
        <Button type="submit" className={errors.value ? "mb-7" : ""}>
          Log
        </Button>
      </div>
      {saveEntry.isError ? (
        <p role="alert" className="text-sm font-medium text-danger">
          Could not save that value. It has been undone, so please try again.
        </p>
      ) : null}
    </form>
  );
}
