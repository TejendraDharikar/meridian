"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm, useWatch, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import { type CalendarDate, formatLongDate } from "@/lib/calendar-date";
import { minorToDecimalString, parseAmountToMinor } from "@/lib/money";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateRecurring, useUpdateRecurring } from "../api/use-recurring";
import { describeSchedule } from "../recurrence-labels";
import {
  createRecurringFormSchema,
  MAX_NOTE_LENGTH,
  NO_CATEGORY,
  NO_END_DATE,
  type RecurringFormValues,
} from "../schemas";
import type { RecurrenceFrequency, RecurringTransaction, TransactionType } from "../types";

const TYPE_OPTIONS: readonly { value: TransactionType; label: string }[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
];

const FREQUENCY_OPTIONS: readonly { value: RecurrenceFrequency; label: string }[] = [
  { value: "WEEKLY", label: "Every week" },
  { value: "MONTHLY", label: "Every month" },
  { value: "YEARLY", label: "Every year" },
];

/** API field names that differ from the form's. */
const SERVER_FIELD_TO_FORM_FIELD: Record<string, keyof RecurringFormValues> = {
  type: "type",
  amountMinor: "amount",
  categoryId: "categoryId",
  note: "note",
  frequency: "frequency",
  startDate: "startDate",
  endDate: "endDate",
};

interface RecurringFormProps {
  /** Currency for a new rule; an edited rule keeps its own. */
  currency: string;
  today: CalendarDate;
  /** When given, the form edits this rule; its schedule cannot change. */
  rule?: RecurringTransaction;
  onClose: () => void;
}

function defaultValuesFor(
  rule: RecurringTransaction | undefined,
  today: CalendarDate,
): RecurringFormValues {
  if (!rule) {
    return {
      type: "EXPENSE",
      amount: "",
      categoryId: NO_CATEGORY,
      note: "",
      frequency: "MONTHLY",
      startDate: today,
      endDate: NO_END_DATE,
    };
  }
  return {
    type: rule.type,
    amount: minorToDecimalString(rule.amountMinor, rule.currency),
    categoryId: rule.categoryId ?? NO_CATEGORY,
    note: rule.note ?? "",
    frequency: rule.frequency,
    startDate: rule.startDate,
    endDate: rule.endDate ?? NO_END_DATE,
  };
}

function showServerFieldErrors(error: unknown, setError: UseFormSetError<RecurringFormValues>) {
  for (const [field, message] of getBodyFieldErrors(error)) {
    const formField = SERVER_FIELD_TO_FORM_FIELD[field];
    if (formField) setError(formField, { message });
  }
}

/** Adds a repeating expense or income, or changes one (from the next repeat on). */
export function RecurringForm({ currency, today, rule, onClose }: RecurringFormProps) {
  const amountCurrency = rule?.currency ?? currency;
  const schema = useMemo(() => createRecurringFormSchema(amountCurrency), [amountCurrency]);
  const createRule = useCreateRecurring();
  const updateRule = useUpdateRecurring();
  const save = rule ? updateRule : createRule;
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<RecurringFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValuesFor(rule, today),
  });
  const type = useWatch({ control, name: "type" });
  const categories = useCategories(type);

  const onSubmit = handleSubmit((values) => {
    const amountMinor = parseAmountToMinor(values.amount, amountCurrency);
    if (amountMinor === null) return;
    const note = values.note.trim();
    const callbacks = {
      onSuccess: onClose,
      onError: (error: unknown) => {
        showServerFieldErrors(error, setError);
      },
    };
    if (rule) {
      updateRule.mutate(
        {
          params: { path: { recurringTransactionId: rule.id } },
          body: {
            type: values.type,
            amountMinor,
            categoryId: values.categoryId || null,
            note: note || null,
            endDate: values.endDate || null,
          },
        },
        callbacks,
      );
      return;
    }
    createRule.mutate(
      {
        body: {
          type: values.type,
          amountMinor,
          frequency: values.frequency,
          startDate: values.startDate,
          ...(values.categoryId ? { categoryId: values.categoryId } : {}),
          ...(note ? { note } : {}),
          ...(values.endDate ? { endDate: values.endDate } : {}),
        },
      },
      callbacks,
    );
  });

  const title = rule ? "Edit repeating transaction" : "Add a repeating transaction";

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
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <SegmentedChoice
            legend="Type"
            name="recurring-type"
            options={TYPE_OPTIONS}
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              // Categories belong to one type, so a switch clears the choice.
              setValue("categoryId", NO_CATEGORY);
            }}
          />
        )}
      />
      <TextField
        label={`Amount (${amountCurrency})`}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        error={errors.amount?.message}
        {...register("amount")}
      />
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <SelectField label="Category" error={errors.categoryId?.message} {...field}>
            <option value={NO_CATEGORY}>No category</option>
            {categories.data?.items.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
        )}
      />
      <TextField
        label="Note (optional)"
        maxLength={MAX_NOTE_LENGTH}
        error={errors.note?.message}
        {...register("note")}
      />
      {rule ? (
        // The schedule is fixed once recorded; changing it means a new rule.
        <p className="text-sm text-ink/75">
          {describeSchedule(rule)}, since {formatLongDate(rule.startDate)}. To change the schedule,
          delete this and add a new one.
        </p>
      ) : (
        <>
          <SelectField label="Repeats" {...register("frequency")}>
            {FREQUENCY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="First date"
            type="date"
            hint="A past date fills in the repeats since then."
            error={errors.startDate?.message}
            {...register("startDate")}
          />
        </>
      )}
      <TextField
        label="Last date (optional)"
        type="date"
        hint="Leave empty to keep repeating."
        error={errors.endDate?.message}
        {...register("endDate")}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {rule ? "Save changes" : "Add repeating transaction"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
