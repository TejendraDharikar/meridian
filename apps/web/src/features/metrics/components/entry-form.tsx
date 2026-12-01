"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { addDays, type CalendarDate } from "@/lib/calendar-date";
import { useSaveEntry } from "../api/use-metric-mutations";
import { parseMetricValue } from "../metric-values";
import { entryFormSchema, type EntryFormValues } from "../schemas";
import type { Metric } from "../types";

interface EntryFormProps {
  metric: Metric;
  today: CalendarDate;
  /** Closes the form; it stays open after a save so several past days can be filled in. */
  onClose: () => void;
}

/**
 * Sets the value for any day up to today, replacing a value already there. Starts on yesterday:
 * today's value is logged from the metric's card.
 */
export function EntryForm({ metric, today, onClose }: EntryFormProps) {
  const saveEntry = useSaveEntry(metric.id, today);
  const {
    register,
    handleSubmit,
    setError,
    resetField,
    formState: { errors },
  } = useForm<EntryFormValues>({
    resolver: zodResolver(entryFormSchema),
    defaultValues: { date: addDays(today, -1), value: "" },
  });

  const onSubmit = handleSubmit(async ({ date, value }) => {
    const parsed = parseMetricValue(value);
    if (parsed === null) return;
    // Calendar dates compare correctly as YYYY-MM-DD strings.
    if (date > today) {
      setError("date", { message: "Choose today or an earlier day" });
      return;
    }
    // Cleared now, not after the save, so a value typed meanwhile for the next day is kept.
    resetField("value");
    await saveEntry.save(date, parsed);
  });

  return (
    <form
      aria-label={`Log ${metric.name} for a day`}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-3"
    >
      {saveEntry.isError ? (
        <FormAlert>Could not save that value. It has been undone, so please try again.</FormAlert>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Day"
          type="date"
          max={today}
          error={errors.date?.message}
          {...register("date")}
        />
        <TextField
          label={metric.unit ? `Value (${metric.unit})` : "Value"}
          type="number"
          inputMode="decimal"
          step="any"
          error={errors.value?.message}
          {...register("value")}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Save day</Button>
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </form>
  );
}
