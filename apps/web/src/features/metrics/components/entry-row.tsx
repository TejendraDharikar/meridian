"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { RowActions } from "@/components/ui/row-actions";
import { TextField } from "@/components/ui/text-field";
import { type CalendarDate, formatShortDate } from "@/lib/calendar-date";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteEntry, useSaveEntry } from "../api/use-metric-mutations";
import { formatMetricValue, parseMetricValue } from "../metric-values";
import { entryValueSchema, type EntryValueValues } from "../schemas";
import type { Metric, MetricEntry } from "../types";

type RowMode = "view" | "edit" | "delete";

interface EntryRowProps {
  metric: Metric;
  entry: MetricEntry;
  today: CalendarDate;
}

const SMALL_BUTTON = "px-4 text-sm";

interface EditValueFormProps {
  metric: Metric;
  entry: MetricEntry;
  onSave: (value: number) => void;
  onCancel: () => void;
}

function EditValueForm({ metric, entry, onSave, onCancel }: EditValueFormProps) {
  const day = formatShortDate(entry.date);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EntryValueValues>({
    resolver: zodResolver(entryValueSchema),
    defaultValues: { value: String(entry.value) },
  });

  const onSubmit = handleSubmit(({ value }) => {
    const parsed = parseMetricValue(value);
    if (parsed !== null) onSave(parsed);
  });

  return (
    <form
      aria-label={`Edit ${metric.name} for ${day}`}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-wrap items-end gap-2"
    >
      <div className="min-w-0 flex-1">
        <TextField
          label={`${metric.name} on ${day}`}
          type="number"
          inputMode="decimal"
          step="any"
          error={errors.value?.message}
          {...register("value")}
        />
      </div>
      <Button type="submit" className={SMALL_BUTTON}>
        Save
      </Button>
      <Button variant="secondary" className={SMALL_BUTTON} onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}

/** One day's value, with edit and delete. */
export function EntryRow({ metric, entry, today }: EntryRowProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const saveEntry = useSaveEntry(metric.id, today);
  const deleteEntry = useDeleteEntry(metric.id, today);
  const day = formatShortDate(entry.date);
  const showView = () => {
    setMode("view");
  };
  // The row shows the new value at once; a failure rolls it back and says so below.
  const saveValue = (value: number) => {
    showView();
    void saveEntry.save(entry.date, value);
  };

  if (mode === "edit") {
    return (
      <li className="py-3 motion-safe:animate-row-in">
        <EditValueForm metric={metric} entry={entry} onSave={saveValue} onCancel={showView} />
      </li>
    );
  }
  if (mode === "delete") {
    return (
      <li className="py-3 motion-safe:animate-row-in">
        <DeleteConfirmation
          label={`Delete ${metric.name} for ${day}?`}
          isPending={deleteEntry.isPending}
          errorMessage={
            deleteEntry.isError
              ? getProblemMessage(deleteEntry.error, "Could not delete. Please try again.")
              : undefined
          }
          onConfirm={() => {
            deleteEntry.mutate({ params: { path: { metricId: metric.id, date: entry.date } } });
          }}
          onCancel={showView}
        >
          Delete the value for {day}?
        </DeleteConfirmation>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-2 py-1 motion-safe:animate-row-in">
      {saveEntry.isError ? (
        <p role="alert" className="w-full text-sm font-medium text-danger">
          Could not save that value. It has been undone, so please try again.
        </p>
      ) : null}
      <span>
        <span className="font-semibold">{day}</span>{" "}
        <span className="text-ink/75">· {formatMetricValue(entry.value, metric.unit)}</span>
      </span>
      <RowActions
        className="-mr-3"
        editLabel={`Edit ${metric.name} for ${day}`}
        deleteLabel={`Delete ${metric.name} for ${day}`}
        onEdit={() => {
          setMode("edit");
        }}
        onDelete={() => {
          setMode("delete");
        }}
      />
    </li>
  );
}
