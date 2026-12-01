"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextAreaField } from "@/components/ui/text-area-field";
import { TextField } from "@/components/ui/text-field";
import { addDays, type CalendarDate } from "@/lib/calendar-date";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreatePlan, useUpdatePlan } from "../api/use-plan-mutations";
import { MAX_DESCRIPTION_LENGTH, planFormSchema, type PlanFormValues } from "../schemas";
import type { Plan } from "../types";

/** A new plan starts today and runs for a week unless changed. */
const DEFAULT_PLAN_DAYS = 7;
const FORM_FIELDS: readonly (keyof PlanFormValues)[] = [
  "title",
  "startDate",
  "endDate",
  "description",
];

interface PlanFormProps {
  today: CalendarDate;
  /** When given, the form edits this plan instead of adding a new one. */
  plan?: Plan;
  /** Called after a successful save (both modes) or on cancel (edit mode). */
  onClose?: () => void;
}

function defaultValuesFor(plan: Plan | undefined, today: CalendarDate): PlanFormValues {
  return {
    title: plan?.title ?? "",
    startDate: plan?.startDate ?? today,
    endDate: plan?.endDate ?? addDays(today, DEFAULT_PLAN_DAYS - 1),
    description: plan?.description ?? "",
  };
}

function isFormField(name: string): name is keyof PlanFormValues {
  return FORM_FIELDS.some((field) => field === name);
}

function showServerFieldErrors(error: unknown, setError: UseFormSetError<PlanFormValues>) {
  for (const [field, message] of getBodyFieldErrors(error)) {
    if (isFormField(field)) setError(field, { message });
  }
}

export function PlanForm({ today, plan, onClose }: PlanFormProps) {
  const isEditing = plan !== undefined;
  const createPlan = useCreatePlan();
  const updatePlan = useUpdatePlan();
  const save = isEditing ? updatePlan : createPlan;
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    defaultValues: defaultValuesFor(plan, today),
  });

  const onSubmit = handleSubmit((values) => {
    const description = values.description.trim();
    const onError = (error: unknown) => {
      showServerFieldErrors(error, setError);
    };
    if (plan) {
      updatePlan.mutate(
        {
          params: { path: { planId: plan.id } },
          body: { ...values, description: description || null },
        },
        { onSuccess: () => onClose?.(), onError },
      );
      return;
    }
    createPlan.mutate(
      {
        body: {
          title: values.title,
          startDate: values.startDate,
          endDate: values.endDate,
          ...(description ? { description } : {}),
        },
      },
      {
        onSuccess: () => {
          reset(defaultValuesFor(undefined, today));
          onClose?.();
        },
        onError,
      },
    );
  });

  return (
    <form
      aria-label={isEditing ? `Edit ${plan.title}` : "Add a plan"}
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
        placeholder="Annapurna base camp trek"
        error={errors.title?.message}
        {...register("title")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Start date"
          type="date"
          error={errors.startDate?.message}
          {...register("startDate")}
        />
        <TextField
          label="End date"
          type="date"
          error={errors.endDate?.message}
          {...register("endDate")}
        />
      </div>
      <TextAreaField
        label="Notes (optional)"
        maxLength={MAX_DESCRIPTION_LENGTH}
        error={errors.description?.message}
        {...register("description")}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {isEditing ? "Save changes" : "Add plan"}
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
