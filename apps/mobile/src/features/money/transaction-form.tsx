import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { DateField } from "@/components/date-field";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { makeClientId } from "@/lib/ids";
import { minorToDecimalString, parseAmountToMinor } from "@/lib/money";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { SPACING } from "@/lib/theme";
import { BudgetOverageWarning } from "./budget-overage-warning";
import type { DraftExpense } from "./budget-warning";
import { categoryChoices, TYPE_CHOICES } from "./category-choices";
import { QuickAdd } from "./quick-add-line";
import type { QuickFill } from "./quick-fill";
import {
  createTransactionFormSchema,
  NO_CATEGORY,
  type TransactionFormOutput,
  type TransactionType,
} from "./transaction-form-schema";
import type { Category, Transaction } from "./types";
import type { NewTransactionBody, UpdateTransactionVariables } from "./transaction-writes";
import { useAddTransaction, useEditTransaction } from "./use-transaction-writes";

const ADD_FAILED = "Could not add the transaction. Please try again.";
const EDIT_FAILED = "Could not save the transaction. Please try again.";

interface TransactionFormProps {
  /** Today where the user lives, which a new transaction starts on. */
  today: CalendarDate;
  /** The user's currency, for a new transaction; an edited one keeps its own. */
  currency: string;
  /** The transaction to edit; left out, the form adds a new one. */
  transaction?: Transaction;
  categories: readonly Category[];
  onClose: () => void;
}

/** The changes for an edit: an emptied category or note is removed, so it is sent as null. */
function toChanges(
  { type, amount, categoryId, note }: TransactionFormOutput,
  date: CalendarDate,
  savedDate: CalendarDate,
): UpdateTransactionVariables["body"] {
  return {
    // Left out when untouched, so a day changed on another device meanwhile stays.
    ...(date === savedDate ? {} : { date }),
    type,
    amountMinor: amount,
    categoryId: categoryId === NO_CATEGORY ? null : categoryId,
    note: note === "" ? null : note,
  };
}

/** The request body for a new one: empty optional fields are left out, not sent empty. */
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
 * Type, amount, date, category and note for a transaction; a new one also has a line that fills in
 * the rest. Closes once it is saved, or queued offline.
 */
export function TransactionForm({
  today,
  currency: userCurrency,
  transaction,
  categories,
  onClose,
}: Readonly<TransactionFormProps>) {
  const addTransaction = useAddTransaction();
  const editTransaction = useEditTransaction();
  const save = transaction ? editTransaction : addTransaction;
  const currency = transaction?.currency ?? userCurrency;
  const [type, setType] = useState<TransactionType>(transaction?.type ?? "EXPENSE");
  const [amount, setAmount] = useState(
    transaction ? minorToDecimalString(transaction.amountMinor, currency) : "",
  );
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? NO_CATEGORY);
  const [note, setNote] = useState(transaction?.note ?? "");
  const [date, setDate] = useState(transaction?.date ?? today);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // One ID per draft: if a save fails after reaching the server, trying again does not add twice.
  const [draftId] = useState(makeClientId);
  const serverFieldErrors = getBodyFieldErrors(save.error);
  const hasOtherError = save.isError && serverFieldErrors.size === 0;

  const chooseType = (chosen: TransactionType) => {
    setType(chosen);
    // An expense category does not fit an income, and the other way round.
    setCategoryId(NO_CATEGORY);
  };

  const readDraftExpense = (): DraftExpense | undefined => {
    const amountMinor = parseAmountToMinor(amount, currency);
    if (type !== "EXPENSE" || categoryId === NO_CATEGORY || amountMinor === null) return undefined;
    return { categoryId, amountMinor, currency, date };
  };
  const draftExpense = readDraftExpense();

  const fillIn = ({ values }: QuickFill) => {
    setType(values.type);
    setAmount(values.amount);
    setCategoryId(values.categoryId);
    setNote(values.note);
    // Two days in one line leave it open; the line's message then says to check the date.
    setDate(values.date === "" ? today : values.date);
    setFieldErrors({});
  };

  const submit = () => {
    const schema = createTransactionFormSchema(currency);
    const checked = checkForm(schema, { type, amount, categoryId, note });
    setFieldErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    if (transaction) {
      const changes = toChanges(checked.values, date, transaction.date);
      editTransaction.save(transaction, changes, { onDone: onClose });
    } else {
      addTransaction.save(toRequest(checked.values, draftId, date, currency), {
        onDone: onClose,
      });
    }
  };

  return (
    <View style={styles.form}>
      {hasOtherError ? (
        <Notice message={requestErrorMessage(save.error, transaction ? EDIT_FAILED : ADD_FAILED)} />
      ) : null}
      {transaction ? null : (
        <QuickAdd currency={currency} today={today} categories={categories} onFill={fillIn} />
      )}
      <ChoiceGroup label="Type" choices={TYPE_CHOICES} value={type} onChange={chooseType} />
      <TextField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={fieldErrors.amount ?? serverFieldErrors.get("amountMinor")}
        keyboardType="decimal-pad"
        // A new one starts in the line above.
        autoFocus={transaction !== undefined}
      />
      <DateField
        label="Date"
        value={date}
        onChange={setDate}
        error={serverFieldErrors.get("date")}
      />
      <ChoiceGroup
        label="Category"
        choices={categoryChoices(categories, type)}
        value={categoryId}
        onChange={setCategoryId}
      />
      {draftExpense ? <BudgetOverageWarning draft={draftExpense} saved={transaction} /> : null}
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        error={fieldErrors.note ?? serverFieldErrors.get("note")}
        onSubmitEditing={submit}
      />
      <Button
        label={transaction ? "Save" : "Add"}
        pendingLabel={transaction ? "Saving…" : "Adding…"}
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.md },
});
