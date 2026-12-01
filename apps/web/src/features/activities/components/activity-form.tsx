"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import { NewCategoryField } from "@/features/categories/components/new-category-field";
import type { CalendarDate } from "@/lib/calendar-date";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateActivity, useUpdateActivity } from "../api/use-activity-mutations";
import {
  activityFormSchema,
  type ActivityFormValues,
  DEFAULT_ACTIVITY_MINUTES,
  NO_CATEGORY,
} from "../schemas";
import type { Activity } from "../types";

const FORM_FIELDS: readonly (keyof ActivityFormValues)[] = ["title", "minutes", "categoryId"];

interface ActivityFormProps {
  date: CalendarDate;
  /** When given, the form edits this activity instead of adding a new one. */
  activity?: Activity;
  /** Called after a successful save or on cancel (edit mode only). */
  onClose?: () => void;
}

function defaultValuesFor(activity: Activity | undefined): ActivityFormValues {
  return {
    title: activity?.title ?? "",
    minutes: activity?.minutes ?? DEFAULT_ACTIVITY_MINUTES,
    categoryId: activity?.categoryId ?? NO_CATEGORY,
  };
}

function isFormField(name: string): name is keyof ActivityFormValues {
  return FORM_FIELDS.some((field) => field === name);
}

/** Shows the API's field errors next to the matching inputs. */
function showServerFieldErrors(error: unknown, setError: UseFormSetError<ActivityFormValues>) {
  for (const [field, message] of getBodyFieldErrors(error)) {
    if (isFormField(field)) setError(field, { message });
  }
}

export function ActivityForm({ date, activity, onClose }: ActivityFormProps) {
  const isEditing = activity !== undefined;
  const categories = useCategories("ACTIVITY");
  const createActivity = useCreateActivity();
  const updateActivity = useUpdateActivity();
  const save = isEditing ? updateActivity : createActivity;
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: defaultValuesFor(activity),
  });

  const onSubmit = handleSubmit((values) => {
    const onError = (error: unknown) => {
      showServerFieldErrors(error, setError);
    };
    if (activity) {
      updateActivity.mutate(
        {
          params: { path: { activityId: activity.id } },
          body: { ...values, categoryId: values.categoryId || null },
        },
        { onSuccess: () => onClose?.(), onError },
      );
      return;
    }
    const { categoryId, ...rest } = values;
    createActivity.mutate(
      { body: { date, ...rest, ...(categoryId ? { categoryId } : {}) } },
      {
        onSuccess: () => {
          reset(defaultValuesFor(undefined));
          onClose?.();
        },
        onError,
      },
    );
  });

  const title = isEditing ? `Edit ${activity.title}` : "Add an activity";

  return (
    <form
      aria-label={title}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {save.isError && getBodyFieldErrors(save.error).size === 0 ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      <TextField
        label="Title"
        maxLength={120}
        placeholder="Morning run"
        error={errors.title?.message}
        {...register("title")}
      />
      <TextField
        label="Minutes"
        type="number"
        inputMode="numeric"
        min={0}
        max={1440}
        error={errors.minutes?.message}
        {...register("minutes", { valueAsNumber: true })}
      />
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <SelectField
            label="Category"
            error={
              errors.categoryId?.message ??
              (categories.isError ? "Could not load your categories" : undefined)
            }
            {...field}
          >
            <option value={NO_CATEGORY}>No category</option>
            {categories.data?.items.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
        )}
      />
      <NewCategoryField
        kind="ACTIVITY"
        onCreated={(category) => {
          setValue("categoryId", category.id);
        }}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {isEditing ? "Save changes" : "Add activity"}
        </Button>
        {onClose ? (
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
