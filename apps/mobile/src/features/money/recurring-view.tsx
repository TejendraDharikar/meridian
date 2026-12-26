import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { RecurringCard } from "./recurring-card";
import { RecurringForm } from "./recurring-form";
import { useCategoriesById } from "./use-money";
import { useRecurringTransactions } from "./use-recurring";

const LOAD_FAILED = "Could not load your repeating payments. Pull down to try again.";
const NOTHING_REPEATS =
  "Nothing repeats yet. Add rent, salary or bills once and they are recorded for you.";

interface RecurringViewProps {
  /** Currency for a new rule. */
  currency: string;
  today: CalendarDate;
}

/** Expenses and income that repeat, the next one first. */
export function RecurringView({ currency, today }: Readonly<RecurringViewProps>) {
  const colors = useColors();
  const { data: rules, error } = useRecurringTransactions();
  const categoriesById = useCategoriesById();
  const categories = [...(categoriesById.data?.values() ?? [])];
  const [isAdding, setIsAdding] = useState(false);

  return (
    <>
      {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
      {isAdding ? (
        <RecurringForm
          currency={currency}
          today={today}
          categories={categories}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <Button
          label="Add repeating payment"
          onPress={() => {
            setIsAdding(true);
          }}
        />
      )}
      {rules?.length === 0 && !isAdding ? (
        <Text style={{ color: colors.inkMuted }}>{NOTHING_REPEATS}</Text>
      ) : null}
      {rules?.map((rule) => (
        <RecurringCard key={rule.id} rule={rule} categories={categories} today={today} />
      ))}
      {rules || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
    </>
  );
}
