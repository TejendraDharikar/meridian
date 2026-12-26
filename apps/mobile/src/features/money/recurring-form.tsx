import type { components } from "@meridian/contract";
import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup, type Choice } from "@/components/choice-group";
import { DateField } from "@/components/date-field";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { PickerField } from "@/components/picker-field";
import { TextButton } from "@/components/text-button";
import { TextField } from "@/components/text-field";
import { pickDate } from "@/lib/date-picker";
import { formatFullDate, type CalendarDate } from "@/lib/dates";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { minorToDecimalString } from "@/lib/money";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { categoryChoices, TYPE_CHOICES } from "./category-choices";
import { describeSchedule } from "./recurrence-labels";
import { createRecurringFormSchema, type RecurringFormOutput } from "./recurring-form-schema";
import { NO_CATEGORY, type TransactionType } from "./transaction-form-schema";
import type { Category, RecurrenceFrequency, RecurringTransaction } from "./types";
import { useCreateRecurring, useUpdateRecurring } from "./use-recurring";

type Schemas = components["schemas"];

const SAVE_FAILED = "Could not save. Please try again.";

const FREQUENCY_CHOICES: readonly Choice<RecurrenceFrequency>[] = [
  { value: "WEEKLY", label: "Every week" },
  { value: "MONTHLY", label: "Every month" },
  { value: "YEARLY", label: "Every year" },
];

/** The body for a new rule: empty optional fields are left out, not sent empty. */
function toRequest(values: RecurringFormOutput): Schemas["CreateRecurringTransactionRequest"] {
  const { type, amount, categoryId, note, frequency, startDate, endDate } = values;
  return {
    type,
    amountMinor: amount,
    frequency,
    startDate,
    ...(categoryId === NO_CATEGORY ? {} : { categoryId }),
    ...(note ? { note } : {}),
    ...(endDate ? { endDate } : {}),
  };
}

/** The changes for an edit: an emptied field is removed, so it is sent as null. */
function toChanges(values: RecurringFormOutput): Schemas["UpdateRecurringTransactionRequest"] {
  const { type, amount, categoryId, note, endDate } = values;
  return {
    type,
    amountMinor: amount,
    categoryId: categoryId === NO_CATEGORY ? null : categoryId,
    note: note === "" ? null : note,
    endDate,
  };
}

interface EndDateFieldProps {
  value: CalendarDate | null;
  /** Where the calendar opens while there is no end. */
  startDate: CalendarDate;
  onChange: (date: CalendarDate | null) => void;
  error: string | undefined;
}

function EndDateField({ value, startDate, onChange, error }: Readonly<EndDateFieldProps>) {
  return (
    <>
      <PickerField
        label="Last date (optional)"
        text={value ? formatFullDate(value) : "Keeps repeating"}
        hint="Opens a calendar"
        error={error}
        onPress={() => {
          pickDate({ value: value ?? startDate, onPick: onChange });
        }}
      />
      {value ? (
        <TextButton
          label="Remove the last date"
          onPress={() => {
            onChange(null);
          }}
        />
      ) : null}
    </>
  );
}

interface RecurringFormProps {
  /** Currency for a new rule; an edited one keeps its own. */
  currency: string;
  today: CalendarDate;
  categories: readonly Category[];
  /** The rule to edit; left out, the form adds one. Its schedule cannot change. */
  rule?: RecurringTransaction;
  onClose: () => void;
}

/** Adds a repeating expense or income, or changes one from its next repeat on. */
export function RecurringForm({
  currency: userCurrency,
  today,
  categories,
  rule,
  onClose,
}: Readonly<RecurringFormProps>) {
  const colors = useColors();
  const createRule = useCreateRecurring();
  const updateRule = useUpdateRecurring();
  const save = rule ? updateRule : createRule;
  const currency = rule?.currency ?? userCurrency;
  const [type, setType] = useState<TransactionType>(rule?.type ?? "EXPENSE");
  const [amount, setAmount] = useState(
    rule ? minorToDecimalString(rule.amountMinor, currency) : "",
  );
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? NO_CATEGORY);
  const [note, setNote] = useState(rule?.note ?? "");
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(rule?.frequency ?? "MONTHLY");
  const [startDate, setStartDate] = useState(rule?.startDate ?? today);
  const [endDate, setEndDate] = useState(rule?.endDate ?? null);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = getBodyFieldErrors(save.error);

  const chooseType = (chosen: TransactionType) => {
    setType(chosen);
    // An expense category does not fit an income, and the other way round.
    setCategoryId(NO_CATEGORY);
  };

  const submit = () => {
    const values = { type, amount, categoryId, note, frequency, startDate, endDate };
    const checked = checkForm(createRecurringFormSchema(currency), values);
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    if (rule) {
      const change = { ruleId: rule.id, body: toChanges(checked.values) };
      updateRule.mutate(change, { onSuccess: onClose });
    } else {
      createRule.mutate(toRequest(checked.values), { onSuccess: onClose });
    }
  };

  return (
    <Card>
      <Heading size="card">{rule ? "Edit repeating payment" : "New repeating payment"}</Heading>
      {save.isError && serverErrors.size === 0 ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <ChoiceGroup label="Type" choices={TYPE_CHOICES} value={type} onChange={chooseType} />
      <TextField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        error={formErrors.amount ?? serverErrors.get("amountMinor")}
        keyboardType="decimal-pad"
      />
      <ChoiceGroup
        label="Category"
        choices={categoryChoices(categories, type)}
        value={categoryId}
        onChange={setCategoryId}
        error={serverErrors.get("categoryId")}
      />
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        error={formErrors.note ?? serverErrors.get("note")}
      />
      {rule ? (
        <Text style={{ color: colors.inkMuted }}>
          {describeSchedule(rule)}, since {formatFullDate(rule.startDate)}. To change the schedule,
          delete this and add a new one.
        </Text>
      ) : (
        <>
          <ChoiceGroup
            label="Repeats"
            choices={FREQUENCY_CHOICES}
            value={frequency}
            onChange={setFrequency}
          />
          <DateField
            label="First date"
            value={startDate}
            onChange={setStartDate}
            error={serverErrors.get("startDate")}
          />
          <Text style={{ color: colors.inkMuted }}>
            A past date fills in the repeats since then.
          </Text>
        </>
      )}
      <EndDateField
        value={endDate}
        startDate={startDate}
        onChange={setEndDate}
        error={formErrors.endDate ?? serverErrors.get("endDate")}
      />
      <Button label="Save" pendingLabel="Saving…" isPending={save.isPending} onPress={submit} />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}
