"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage, isProblem } from "@/lib/problem";
import { useCreateMetric, useUpdateMetric } from "../api/use-metric-mutations";
import {
  MAX_NAME_LENGTH,
  MAX_UNIT_LENGTH,
  metricFormSchema,
  type MetricFormValues,
} from "../schemas";
import type { Metric } from "../types";

const HTTP_CONFLICT = 409;
const DUPLICATE_NAME_MESSAGE = "You already have a metric with this name";

interface MetricFormProps {
  /** When given, the form edits this metric instead of adding a new one. */
  metric?: Metric;
  /** Called with the saved metric, so the screen can select a new one. */
  onSaved?: (metric: Metric) => void;
  onCancel: () => void;
}

function isFormField(name: string): name is keyof MetricFormValues {
  return name === "name" || name === "unit";
}

/** Puts server errors next to their field; a duplicate name belongs to the name field. */
function showServerErrors(error: unknown, setError: UseFormSetError<MetricFormValues>) {
  if (isProblem(error) && error.status === HTTP_CONFLICT) {
    setError("name", { message: DUPLICATE_NAME_MESSAGE });
    return;
  }
  for (const [field, message] of getBodyFieldErrors(error)) {
    if (isFormField(field)) setError(field, { message });
  }
}

function hasFieldErrors(error: unknown): boolean {
  return (isProblem(error) && error.status === HTTP_CONFLICT) || getBodyFieldErrors(error).size > 0;
}

export function MetricForm({ metric, onSaved, onCancel }: MetricFormProps) {
  const isEditing = metric !== undefined;
  const createMetric = useCreateMetric();
  const updateMetric = useUpdateMetric();
  const save = isEditing ? updateMetric : createMetric;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<MetricFormValues>({
    resolver: zodResolver(metricFormSchema),
    defaultValues: { name: metric?.name ?? "", unit: metric?.unit ?? "" },
  });

  const onSubmit = handleSubmit(({ name, unit }) => {
    const callbacks = {
      onSuccess: (saved: Metric) => onSaved?.(saved),
      onError: (error: unknown) => {
        showServerErrors(error, setError);
      },
    };
    if (metric) {
      updateMetric.mutate(
        { params: { path: { metricId: metric.id } }, body: { name, unit: unit || null } },
        callbacks,
      );
      return;
    }
    createMetric.mutate({ body: { name, ...(unit ? { unit } : {}) } }, callbacks);
  });

  return (
    <form
      aria-label={isEditing ? `Edit ${metric.name}` : "Add a metric"}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {save.isError && !hasFieldErrors(save.error) ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Name"
          maxLength={MAX_NAME_LENGTH}
          placeholder="Sleep"
          error={errors.name?.message}
          {...register("name")}
        />
        <TextField
          label="Unit (optional)"
          maxLength={MAX_UNIT_LENGTH}
          placeholder="hours"
          error={errors.unit?.message}
          {...register("unit")}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {isEditing ? "Save changes" : "Add metric"}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
