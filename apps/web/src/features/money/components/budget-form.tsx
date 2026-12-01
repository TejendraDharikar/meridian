"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { Controller, useForm, type UseFormSetError } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import { NewCategoryField } from "@/features/categories/components/new-category-field";
import { minorToDecimalString, parseAmountToMinor } from "@/lib/money";
import { getBodyFieldErrors, getProblemMessage, isProblem } from "@/lib/problem";
import { useCreateBudget, useUpdateBudget } from "../api/use-budget-mutations";
import { type BudgetFormValues, createBudgetFormSchema } from "../schemas";
import type { BudgetProgress } from "../types";

const HTTP_CONFLICT = 409;
const NO_CATEGORY = "";

/** API field names that differ from the form's. */
const SERVER_FIELD_TO_FORM_FIELD: Record<string, keyof BudgetFormValues> = {
  categoryId: "categoryId",
  amountMinor: "amount",
};

interface BudgetFormProps {
  /** Currency for a new budget; an edited budget keeps its own. */
  currency: string;
  /** Categories that already have a budget, left out of the choices. */
  takenCategoryIds: ReadonlySet<string>;
  /** When given, the form changes this budget's limit instead of adding a budget. */
  budget?: BudgetProgress;
  /** Adds a budget for this category without asking which ("Set budget" on a spending row). */
  presetCategory?: { id: string; name: string } | undefined;
  onClose: () => void;
}

/** A second budget for a category is a 409; it belongs next to the category field. */
function showServerErrors(error: unknown, setError: UseFormSetError<BudgetFormValues>) {
  if (isProblem(error) && error.status === HTTP_CONFLICT) {
    setError("categoryId", { message: "This category already has a budget" });
    return;
  }
  for (const [field, message] of getBodyFieldErrors(error)) {
    const formField = SERVER_FIELD_TO_FORM_FIELD[field];
    if (formField) setError(formField, { message });
  }
}

function hasFieldError(error: unknown): boolean {
  return (isProblem(error) && error.status === HTTP_CONFLICT) || getBodyFieldErrors(error).size > 0;
}

function formTitle(
  budget: BudgetProgress | undefined,
  presetCategory: { name: string } | undefined,
): string {
  if (budget) return `Edit ${budget.categoryName} budget`;
  return presetCategory ? `Set a ${presetCategory.name} budget` : "Add a budget";
}

/** Adds a monthly limit for an expense category, or changes an existing budget's limit. */
export function BudgetForm({
  currency,
  takenCategoryIds,
  budget,
  presetCategory,
  onClose,
}: BudgetFormProps) {
  const isEditing = budget !== undefined;
  const amountCurrency = budget?.currency ?? currency;
  const schema = useMemo(() => createBudgetFormSchema(amountCurrency), [amountCurrency]);
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const save = isEditing ? updateBudget : createBudget;
  const categories = useCategories("EXPENSE");
  const choices = (categories.data?.items ?? []).filter(
    (category) => !takenCategoryIds.has(category.id),
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<BudgetFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      categoryId: budget?.categoryId ?? presetCategory?.id ?? NO_CATEGORY,
      amount: budget ? minorToDecimalString(budget.amountMinor, budget.currency) : "",
    },
  });

  const onSubmit = handleSubmit((values) => {
    const amountMinor = parseAmountToMinor(values.amount, amountCurrency);
    if (amountMinor === null) return;
    const callbacks = {
      onSuccess: onClose,
      onError: (error: unknown) => {
        showServerErrors(error, setError);
      },
    };
    if (budget) {
      updateBudget.mutate(
        { params: { path: { budgetId: budget.id } }, body: { amountMinor } },
        callbacks,
      );
      return;
    }
    createBudget.mutate({ body: { categoryId: values.categoryId, amountMinor } }, callbacks);
  });

  const title = formTitle(budget, presetCategory);
  const isCategoryChosen = isEditing || presetCategory !== undefined;

  return (
    <form
      aria-label={title}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {save.isError && !hasFieldError(save.error) ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      {isCategoryChosen ? null : (
        <>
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
                <option value={NO_CATEGORY}>Select a category</option>
                {choices.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectField>
            )}
          />
          <NewCategoryField
            kind="EXPENSE"
            onCreated={(category) => {
              setValue("categoryId", category.id);
            }}
          />
        </>
      )}
      <TextField
        label={`Monthly limit (${amountCurrency})`}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        error={errors.amount?.message}
        {...register("amount")}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          {isEditing ? "Save changes" : "Add budget"}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
