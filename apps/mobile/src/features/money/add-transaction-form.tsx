import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup, type Choice } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { makeClientId } from "@/lib/ids";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { SPACING } from "@/lib/theme";
import {
  createTransactionFormSchema,
  NO_CATEGORY,
  type TransactionFormOutput,
  type TransactionType,
} from "./transaction-form-schema";
import type { Category } from "./use-money";
import type { NewTransactionBody } from "./transaction-writes";
import { useAddTransaction } from "./use-transaction-writes";

const ADD_FAILED = "Could not add the transaction. Please try again.";

const TYPE_CHOICES: readonly Choice<TransactionType>[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
];

interface AddTransactionFormProps {
  /** The day the transaction is for: today where the user lives. */
  date: CalendarDate;
  currency: string;
  categories: readonly Category[];
  onClose: () => void;
}

function categoryChoices(categories: readonly Category[], type: TransactionType) {
  const matching = categories
    .filter((category) => category.kind === type)
    .map((category) => ({ value: category.id, label: category.name }));
  return [{ value: NO_CATEGORY, label: "None" }, ...matching];
}

/** The request body: empty optional fields are left out, not sent empty. */
function toRequest(
  { type, amount, categoryId, note }: TransactionFormOutput,
  id: string,
  date: CalendarDate,
  currency: string,
): NewTransactionBody {
  return {
    id,
    type,
    currency,
    amountMinor: amount,
    date,
    ...(categoryId === NO_CATEGORY ? {} : { categoryId }),
    ...(note ? { note } : {}),
  };
}

/**
 * Type, amount, category and note for a new transaction today. Closes once it is saved, or
 * queued offline.
 */
export function AddTransactionForm({
  date,
  currency,
  categories,
  onClose,
}: Readonly<AddTransactionFormProps>) {
  const addTransaction = useAddTransaction();
  const [type, setType] = useState<TransactionType>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState(NO_CATEGORY);
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // One ID per draft: if a save fails after reaching the server, trying again does not add twice.
  const [draftId] = useState(makeClientId);
  const serverFieldErrors = getBodyFieldErrors(addTransaction.error);
  const hasOtherError = addTransaction.isError && serverFieldErrors.size === 0;

  const chooseType = (chosen: TransactionType) => {
    setType(chosen);
    // An expense category does not fit an income, and the other way round.
    setCategoryId(NO_CATEGORY);
  };

  const submit = () => {
    const schema = createTransactionFormSchema(currency);
    const checked = checkForm(schema, { type, amount, categoryId, note });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    addTransaction.save(toRequest(checked.values, draftId, date, currency), { onDone: onClose });
  };

  return (
    <View style={styles.form}>
      {hasOtherError ? (
        <Notice message={requestErrorMessage(addTransaction.error, ADD_FAILED)} />
      ) : null}
      <ChoiceGroup label="Type" choices={TYPE_CHOICES} value={type} onChange={chooseType} />
      <TextField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={fieldErrors.amount ?? serverFieldErrors.get("amountMinor")}
        keyboardType="decimal-pad"
        autoFocus
      />
      <ChoiceGroup
        label="Category"
        choices={categoryChoices(categories, type)}
        value={categoryId}
        onChange={setCategoryId}
      />
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        error={fieldErrors.note ?? serverFieldErrors.get("note")}
        onSubmitEditing={submit}
      />
      <Button
        label="Add"
        pendingLabel="Adding…"
        isPending={addTransaction.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.md },
});
