import { type CalendarDate, formatShortDate } from "@/lib/calendar-date";
import type { Category } from "@/features/categories/types";
import type { RecurrenceFrequency, RecurringTransaction } from "./types";

const DISPLAY_LOCALE = "en-GB";

const FREQUENCY_WORDS: Record<RecurrenceFrequency, string> = {
  WEEKLY: "weekly",
  MONTHLY: "monthly",
  YEARLY: "yearly",
};

const ORDINAL_RULES = new Intl.PluralRules("en", { type: "ordinal" });
const ORDINAL_SUFFIXES: Record<Intl.LDMLPluralRule, string> = {
  zero: "th",
  one: "st",
  two: "nd",
  few: "rd",
  many: "th",
  other: "th",
};

function asUtcDate(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(day: number): string {
  return `${String(day)}${ORDINAL_SUFFIXES[ORDINAL_RULES.select(day)]}`;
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
