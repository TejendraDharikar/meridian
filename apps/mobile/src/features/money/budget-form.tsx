import { useState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { minorToDecimalString } from "@/lib/money";
import { getBodyFieldErrors, isProblem, requestErrorMessage } from "@/lib/problem";
import { createBudgetFormSchema } from "./budget-form-schema";
import type { BudgetProgress, Category } from "./types";
import { useCreateBudget, useUpdateBudget } from "./use-budgets";

const HTTP_CONFLICT = 409;
const DUPLICATE_BUDGET = "This category already has a budget";
const SAVE_FAILED = "Could not save the budget. Please try again.";
const NOT_CHOSEN = "";

/** Server errors by field; a conflict can only be about the category. */
function serverFieldErrors(error: unknown): FieldErrors {
  if (isProblem(error) && error.status === HTTP_CONFLICT) return { categoryId: DUPLICATE_BUDGET };
  return Object.fromEntries(getBodyFieldErrors(error));
}

interface BudgetFormProps {
  /** Currency for a new budget; an edited one keeps its own. */
  currency: string;
  /** Expense categories without a budget yet. */
  categories: readonly Category[];
  /** The budget whose limit to change; left out, the form adds one. */
  budget?: BudgetProgress;
  onClose: () => void;
}

/** Adds a monthly limit for an expense category, or changes an existing budget's limit. */
export function BudgetForm({
  currency: userCurrency,
  categories,
  budget,
  onClose,
}: Readonly<BudgetFormProps>) {
  const createBudget = useCreateBudget();
  const updateBudget = useUpdateBudget();
  const save = budget ? updateBudget : createBudget;
  const currency = budget?.currency ?? userCurrency;
  const [categoryId, setCategoryId] = useState(budget?.categoryId ?? NOT_CHOSEN);
  const [amount, setAmount] = useState(
    budget ? minorToDecimalString(budget.amountMinor, currency) : "",
  );
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = serverFieldErrors(save.error);

  const submit = () => {
    const checked = checkForm(createBudgetFormSchema(currency), { categoryId, amount });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const amountMinor = checked.values.amount;
    if (budget) {
      updateBudget.mutate({ budgetId: budget.id, amountMinor }, { onSuccess: onClose });
    } else {
      createBudget.mutate(
        { categoryId: checked.values.categoryId, amountMinor },
        { onSuccess: onClose },
      );
    }
  };

  return (
    <Card>
      <Heading size="card">
        {budget ? `Edit the ${budget.categoryName} budget` : "New budget"}
      </Heading>
      {save.isError && Object.keys(serverErrors).length === 0 ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      {budget ? null : (
        <ChoiceGroup
          label="Category"
          choices={categories.map(({ id, name }) => ({ value: id, label: name }))}
          value={categoryId}
          onChange={setCategoryId}
          error={formErrors.categoryId ?? serverErrors.categoryId}
        />
      )}
      <TextField
        label={`Monthly limit (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={formErrors.amount ?? serverErrors.amountMinor}
        keyboardType="decimal-pad"
        onSubmitEditing={submit}
      />
      <Button
        label="Save budget"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}
