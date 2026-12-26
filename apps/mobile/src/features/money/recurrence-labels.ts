// Copied from apps/web/src/features/money/recurrence-labels.ts, apart from `ordinal`. Keep the rest
// the same; share them on a third copy.

import { type CalendarDate, formatShortDate } from "@/lib/dates";
import type { Category, RecurrenceFrequency, RecurringTransaction } from "./types";

const DISPLAY_LOCALE = "en-GB";

const FREQUENCY_WORDS: Record<RecurrenceFrequency, string> = {
  WEEKLY: "weekly",
  MONTHLY: "monthly",
  YEARLY: "yearly",
};

const ORDINAL_SUFFIXES: Partial<Record<number, string>> = { 1: "st", 2: "nd", 3: "rd" };
/** 11th, 12th and 13th, unlike 1st, 2nd and 3rd. */
const TEENS = [11, 12, 13];
const DECIMAL_BASE = 10;

function asUtcDate(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

/**
 * 1 → "1st", 22 → "22nd", 13 → "13th". For a day of the month. Written by hand, because the app's
 * JavaScript engine has no Intl.PluralRules.
 */
export function ordinal(day: number): string {
  const suffix = TEENS.includes(day) ? undefined : ORDINAL_SUFFIXES[day % DECIMAL_BASE];
  return `${String(day)}${suffix ?? "th"}`;
}

/** "Monthly on the 1st", "Weekly on Mondays" or "Yearly on 5 March", from the start date. */
export function describeSchedule(
  rule: Pick<RecurringTransaction, "frequency" | "startDate">,
): string {
  const start = asUtcDate(rule.startDate);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(DISPLAY_LOCALE, { timeZone: "UTC", ...options }).format(start);
  if (rule.frequency === "WEEKLY") return `Weekly on ${format({ weekday: "long" })}s`;
  if (rule.frequency === "MONTHLY") return `Monthly on the ${ordinal(start.getUTCDate())}`;
  return `Yearly on ${format({ day: "numeric", month: "long" })}`;
}

/** "Repeats monthly", for the tag on transactions a rule recorded. */
export function repeatsTag(frequency: RecurrenceFrequency): string {
  return `Repeats ${FREQUENCY_WORDS[frequency]}`;
}

/** When the rule next records: "Next: today", "Next: Tue 1 Dec", "Paused" or "Ended". */
export function describeTiming(rule: RecurringTransaction, today: CalendarDate): string {
  if (rule.status === "PAUSED") return "Paused";
  if (rule.status === "ENDED" || rule.nextDate === null) return "Ended";
  return `Next: ${rule.nextDate === today ? "today" : formatShortDate(rule.nextDate)}`;
}

/** What to call a rule: its note, else its category, e.g. "Flat rent" or "Uncategorised expense". */
export function ruleName(rule: RecurringTransaction, category: Category | undefined): string {
  if (rule.note) return rule.note;
  return category?.name ?? `Uncategorised ${rule.type === "EXPENSE" ? "expense" : "income"}`;
}

/** The first active rule; the list comes sorted by next date, active rules first. */
export function nextActiveRule(
  rules: readonly RecurringTransaction[],
): RecurringTransaction | undefined {
  return rules.find((rule) => rule.status === "ACTIVE" && rule.nextDate !== null);
}

/** "1 repeating" or "3 repeating". */
export function countLabel(count: number): string {
  return `${String(count)} repeating`;
}
