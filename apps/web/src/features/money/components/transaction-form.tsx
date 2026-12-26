"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useRef } from "react";
import { Controller, useForm, useWatch, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import { NewCategoryField } from "@/features/categories/components/new-category-field";
import { type CalendarDate, isCalendarDate } from "@/lib/calendar-date";
import { minorToDecimalString, parseAmountToMinor } from "@/lib/money";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateTransaction, useUpdateTransaction } from "../api/use-transaction-mutations";
import {
  createTransactionFormSchema,
  MAX_NOTE_LENGTH,
  NO_CATEGORY,
  type TransactionFormValues,
} from "../schemas";
import type { DraftExpense } from "../budget-warning";
import type { Transaction, TransactionType } from "../types";
import type { QuickFill } from "../quick-fill";
import { QuickAdd } from "./quick-add";
import { BudgetOverageWarning } from "./budget-overage-warning";

const TYPE_OPTIONS: readonly { value: TransactionType; label: string }[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
];

/** API field names that differ from the form's. */
const SERVER_FIELD_TO_FORM_FIELD: Record<string, keyof TransactionFormValues> = {
  type: "type",
  amountMinor: "amount",
  date: "date",
  categoryId: "categoryId",
  note: "note",
};

interface TransactionFormProps {
  /** Currency for new transactions; an edited transaction keeps its own. */
  currency: string;
  defaultDate: CalendarDate;
  /** Also offers to fill in the form from one typed line, reading days from this one. */
  quickAddToday?: CalendarDate;
  /** When given, the form edits this transaction instead of adding a new one. */
  transaction?: Transaction;
  /** Called after a successful edit or on cancel (edit mode only). */
  onClose?: () => void;
}

function defaultValuesFor(
  transaction: Transaction | undefined,
  defaultDate: CalendarDate,
): TransactionFormValues {
  if (!transaction) {
    return { type: "EXPENSE", amount: "", date: defaultDate, categoryId: NO_CATEGORY, note: "" };
  }
  return {
    type: transaction.type,
    amount: minorToDecimalString(transaction.amountMinor, transaction.currency),
    date: transaction.date,
    categoryId: transaction.categoryId ?? NO_CATEGORY,
    note: transaction.note ?? "",
  };
}

/** The expense to check against its budget, once it has a category, an amount and a date. */
function toDraftExpense(
  values: Pick<TransactionFormValues, "type" | "amount" | "date" | "categoryId">,
  currency: string,
): DraftExpense | null {
  const amountMinor = parseAmountToMinor(values.amount, currency);
  const isComplete =
    values.type === "EXPENSE" && values.categoryId !== NO_CATEGORY && isCalendarDate(values.date);
  if (!isComplete || amountMinor === null) return null;
  return { categoryId: values.categoryId, amountMinor, currency, date: values.date };
}

function showServerFieldErrors(error: unknown, setError: UseFormSetError<TransactionFormValues>) {
  for (const [field, message] of getBodyFieldErrors(error)) {
    const formField = SERVER_FIELD_TO_FORM_FIELD[field];
    if (formField) setError(formField, { message });
  }
}

/** Browsers centre what gets the focus, which would push the amount to check out of view. */
function focusWithLeastScroll(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true });
  // After the next render, as what it adds to the form moves the button.
  requestAnimationFrame(() => {
    button?.scrollIntoView({ block: "nearest" });
  });
}

export function TransactionForm({
  currency,
  defaultDate,
  quickAddToday,
  transaction,
  onClose,
}: TransactionFormProps) {
  const isEditing = transaction !== undefined;
  const submitRef = useRef<HTMLButtonElement>(null);
  const amountCurrency = transaction?.currency ?? currency;
  const schema = useMemo(() => createTransactionFormSchema(amountCurrency), [amountCurrency]);
  const createTransaction = useCreateTransaction();
  const updateTransaction = useUpdateTransaction();
  const save = isEditing ? updateTransaction : createTransaction;
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaultValuesFor(transaction, defaultDate),
  });
  const [type, amount, date, categoryId] = useWatch({
    control,
    name: ["type", "amount", "date", "categoryId"],
  });
  const categories = useCategories(type);
  const draftExpense = toDraftExpense({ type, amount, date, categoryId }, amountCurrency);

  const onSubmit = handleSubmit((values) => {
    const amountMinor = parseAmountToMinor(values.amount, amountCurrency);
    if (amountMinor === null) return;
    const note = values.note.trim();
    const onError = (error: unknown) => {
      showServerFieldErrors(error, setError);
    };
    if (transaction) {
      updateTransaction.save(
        {
          params: { path: { transactionId: transaction.id } },
          body: {
            type: values.type,
            amountMinor,
            date: values.date,
            categoryId: values.categoryId || null,
            note: note || null,
          },
        },
        { onDone: () => onClose?.(), onError },
      );
      return;
    }
    createTransaction.save(
      {
        type: values.type,
        amountMinor,
        // Sent even though the server would default to it, so a waiting entry shows it too.
        currency: amountCurrency,
        date: values.date,
        ...(values.categoryId ? { categoryId: values.categoryId } : {}),
        ...(note ? { note } : {}),
      },
      {
        onDone: () => {
          reset({ ...defaultValuesFor(undefined, values.date), type: values.type });
          onClose?.();
        },
        onError,
      },
    );
  });

  const fillIn = (fill: QuickFill) => {
    // Without keepFieldsRef, a field cannot be focused until the next render.
    reset(fill.values, { keepFieldsRef: true });
    // On to what is left to do: the first open field that must be filled in, or saving.
    if (fill.missing.includes("amount")) setFocus("amount");
    else if (fill.missing.includes("date")) setFocus("date");
    else focusWithLeastScroll(submitRef.current);
  };

  const title = isEditing ? "Edit transaction" : "Add a transaction";

  const form = (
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
            name="type"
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
      <TextField label="Date" type="date" error={errors.date?.message} {...register("date")} />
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
        key={type}
        kind={type}
        onCreated={(category) => {
          setValue("categoryId", category.id);
        }}
      />
      {draftExpense ? <BudgetOverageWarning draft={draftExpense} saved={transaction} /> : null}
      <TextField
        label="Note (optional)"
        maxLength={MAX_NOTE_LENGTH}
        error={errors.note?.message}
        {...register("note")}
      />
      <div className="flex flex-wrap gap-3">
        <Button
          ref={submitRef}
          // Keeps clear of the phone's tab bar when scrolled to.
          className="scroll-mb-28 sm:scroll-mb-6"
          type="submit"
          isPending={save.isPending}
          pendingLabel="Saving…"
        >
          {isEditing ? "Save changes" : "Add transaction"}
        </Button>
        {onClose ? (
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
  if (quickAddToday === undefined) return form;
  return (
    <div className="flex flex-col gap-5">
      <QuickAdd
        currency={amountCurrency}
        today={quickAddToday}
        defaultDate={defaultDate}
        onFill={fillIn}
      />
      <div className="border-t border-ink/10 pt-5">{form}</div>
    </div>
  );
}
