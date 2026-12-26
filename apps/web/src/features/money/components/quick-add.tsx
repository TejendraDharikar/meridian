"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { useCategories } from "@/features/categories/api/use-categories";
import type { CalendarDate } from "@/lib/calendar-date";
import { useLoadedTransactions } from "../api/use-loaded-transactions";
import { type QuickFill, toQuickFill } from "../quick-fill";

interface QuickAddProps {
  currency: string;
  today: CalendarDate;
  /** For a line that names no day. */
  defaultDate: CalendarDate;
  onFill: (fill: QuickFill) => void;
}

/** Says what to check, naming the parts the line left open. */
function resultMessage({ missing }: QuickFill): string {
  if (missing.length === 0) return "Filled in below. Check it before adding.";
  return `Filled in below, except the ${missing.join(" and ")}. Check it before adding.`;
}

/** One line such as "450 momo yesterday" that fills in the form below. It never saves anything. */
export function QuickAdd({ currency, today, defaultDate, onFill }: QuickAddProps) {
  const expense = useCategories("EXPENSE");
  const income = useCategories("INCOME");
  const loadedTransactions = useLoadedTransactions();
  const [line, setLine] = useState("");
  const [message, setMessage] = useState("");

  return (
    <form
      aria-label="Quick add"
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (line.trim() === "") return;
        const categories = [...(expense.data?.items ?? []), ...(income.data?.items ?? [])];
        const fill = toQuickFill({
          line,
          currency,
          today,
          defaultDate,
          categories,
          earlier: loadedTransactions(),
        });
        setMessage(resultMessage(fill));
        onFill(fill);
      }}
    >
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <TextField
            label="Type it in one line"
            placeholder="450 momo yesterday"
            autoComplete="off"
            enterKeyHint="go"
            value={line}
            onChange={(event) => {
              setLine(event.target.value);
              setMessage("");
            }}
          />
        </div>
        <Button type="submit" variant="secondary">
          Fill in
        </Button>
      </div>
      <p role="status" className="text-sm font-semibold text-ink/75 empty:hidden">
        {message}
      </p>
    </form>
  );
}
