"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import type { CalendarDate } from "@/lib/calendar-date";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateRoutine, useUpdateRoutine } from "../api/use-routines";
import { shortWeekday } from "../routine-labels";
import {
  ALL_WEEKDAYS,
  MAX_MINUTES,
  MAX_TITLE_LENGTH,
  NO_CATEGORY,
  routineFormSchema,
  type RoutineFormValues,
} from "../schemas";
import type { Routine } from "../types";

interface RoutineFormProps {
  /** The day on screen, which a new routine is added to straight away if it is due. */
  date: CalendarDate;
  today: CalendarDate;
  /** When given, the form edits this routine instead of adding one. */
  routine?: Routine;
  onClose: () => void;
}

function DayChoice({
  value,
  onChange,
  error,
}: Readonly<{ value: number[]; onChange: (days: number[]) => void; error: string | undefined }>) {
  const toggle = (day: number) => {
    onChange(value.includes(day) ? value.filter((item) => item !== day) : [...value, day]);
  };
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">Days</legend>
      <div className="flex flex-wrap gap-1">
        {ALL_WEEKDAYS.map((day) => (
          <label
            key={day}
            className="inline-flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-full bg-background px-3 text-sm font-semibold ring-1 ring-ink/10 has-checked:bg-ink has-checked:text-surface has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="checkbox"
              checked={value.includes(day)}
              onChange={() => {
                toggle(day);
              }}
              className="sr-only"
            />
            {shortWeekday(day)}
          </label>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Adds or changes a routine: what it is, how long, its category and the days it comes back. */
export function RoutineForm({ date, today, routine, onClose }: RoutineFormProps) {
  const categories = useCategories("ACTIVITY");
  const createRoutine = useCreateRoutine(date, today);
  const updateRoutine = useUpdateRoutine(date, today);
  const save = routine ? updateRoutine : createRoutine;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RoutineFormValues>({
    resolver: zodResolver(routineFormSchema),
    defaultValues: {
      title: routine?.title ?? "",
      minutes: routine?.minutes ?? 0,
      categoryId: routine?.categoryId ?? NO_CATEGORY,
      weekdays: routine?.weekdays ?? [...ALL_WEEKDAYS],
    },
  });

  const onSubmit = handleSubmit((values) => {
    const weekdays = [...values.weekdays].sort((a, b) => a - b);
    if (routine) {
      updateRoutine.mutate(
        {
          params: { path: { routineId: routine.id } },
          body: { ...values, weekdays, categoryId: values.categoryId || null },
        },
        { onSuccess: onClose },
      );
      return;
    }
    const { categoryId, ...rest } = values;
    createRoutine.mutate(
      { body: { ...rest, weekdays, ...(categoryId ? { categoryId } : {}) } },
      { onSuccess: onClose },
    );
  });

  const formTitle = routine ? `Edit ${routine.title}` : "Add a routine";
  const titleError = errors.title?.message ?? getBodyFieldErrors(save.error).get("title");

  return (
    <form
      aria-label={formTitle}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {save.isError && getBodyFieldErrors(save.error).size === 0 ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      <TextField
        label="Title"
        maxLength={MAX_TITLE_LENGTH}
        placeholder="Morning run"
        error={titleError}
        {...register("title")}
      />
      <Controller
        control={control}
        name="weekdays"
        render={({ field }) => (
          <DayChoice
            value={field.value}
            onChange={field.onChange}
            error={errors.weekdays?.message}
          />
        )}
      />
      <TextField
        label="Minutes (optional)"
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_MINUTES}
        error={errors.minutes?.message}
        {...register("minutes", { valueAsNumber: true })}
      />
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <SelectField label="Category" {...field}>
            <option value={NO_CATEGORY}>No category</option>
            {categories.data?.items.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
        )}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {routine ? "Save changes" : "Add routine"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
