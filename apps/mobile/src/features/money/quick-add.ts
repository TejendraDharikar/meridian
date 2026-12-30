// Copied from apps/web/src/features/money/quick-add.ts. Keep the two the same; share them on a
// third copy.

import type { CalendarDate } from "@/lib/dates";
import { parseAmountToMinor } from "@/lib/money";
import { takeDates } from "./quick-add-date";
import type { TransactionType } from "./transaction-form-schema";

export type UnclearPart = "amount" | "date";

/** What one typed line, such as "450 momo yesterday", says about a transaction. */
export interface QuickEntry {
  /** Null when the line does not say. */
  type: TransactionType | null;
  /** As typed, without grouping commas. Null when unclear. */
  amount: string | null;
  /** Null when the line names no day, or more than one. */
  date: CalendarDate | null;
  note: string;
  /** Missing or said twice, so left for the user to fill in instead of guessing. */
  unclear: UnclearPart[];
}

/** Currencies people write as "Rs". */
const RUPEE_CURRENCIES = ["NPR", "INR", "PKR", "LKR"];
const RUPEE_WORDS = ["rs.", "rs", "rupees", "rupee"];

// "1200", "1,200", "1,20,000" or "12.50". "4,50" is no amount: it could mean 4.50 or 450.
const NUMBER = String.raw`(?:\d{1,3}(?:,\d{2,3})*,\d{3}|\d+)(?:\.\d+)?`;
// Not part of a word ("7up", "2kg"), a percentage, a longer number or another currency ("$5").
const NOT_BEFORE = String.raw`(?<![\p{L}\p{N}\p{Sc}]|[\p{N}][.,-]|-)`;
const NOT_AFTER = String.raw`(?![\p{L}\p{N}%\p{Sc}]|[.,-]\p{N})`;

// Marks where the amount was, so the words next to it can be read.
const AMOUNT_MARK = "\u0000";
const EARNED = new RegExp(
  `\\b(?:got|received) ${AMOUNT_MARK}|${AMOUNT_MARK} received\\b|\\b(?:earned|income|got paid)\\b`,
  "i",
);
const SPENT = /\b(?:spent|paid|bought)\b/i;
const LEADING_VERB = /^(?:i )?(?:got paid|spent|paid|bought|got|received|earned)\b/i;
const LEADING_LINK = /^(?:on|for|at|of)\b/i;
const TRAILING_LINK = /\b(?:on|for|at|of)$/i;

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** How people mark an amount in this currency: its code, its symbol, and "Rs" for rupees. */
function currencyMarks(currency: string): string {
  const symbol = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
  })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value;
  const words = RUPEE_CURRENCIES.includes(currency) ? RUPEE_WORDS : [];
  return [currency, ...(symbol ? [symbol] : []), ...words].map(escapeForRegExp).join("|");
}

/** Takes the amount out of the text: the one marked with the currency, or else the only number. */
function takeAmount(text: string, currency: string): { amount: string | null; rest: string } {
  const marks = currencyMarks(currency);
  const marked = new RegExp(
    `(?<!\\p{L})(?:${marks}) ?(${NUMBER})${NOT_AFTER}|${NOT_BEFORE}(${NUMBER}) ?(?:${marks})(?!\\p{L})`,
    "giu",
  );
  const plain = new RegExp(`${NOT_BEFORE}(${NUMBER})${NOT_AFTER}`, "gu");
  const markedMatches = [...text.matchAll(marked)];
  const matches = markedMatches.length > 0 ? markedMatches : [...text.matchAll(plain)];
  const [match] = matches;
  const amount = (match?.[1] ?? match?.[2] ?? "").replaceAll(",", "");
  if (!match || matches.length > 1 || parseAmountToMinor(amount, currency) === null) {
    return { amount: null, rest: text };
  }
  const end = match.index + match[0].length;
  return { amount, rest: `${text.slice(0, match.index)} ${AMOUNT_MARK} ${text.slice(end)}` };
}

function tidy(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function readType(text: string): TransactionType | null {
  // Income first, as "got paid" also holds "paid".
  if (EARNED.test(text)) return "INCOME";
  return SPENT.test(text) ? "EXPENSE" : null;
}

/** What is left once the amount, the day and "spent … on" are gone. */
function toNote(text: string): string {
  const withoutAmount = tidy(text.replace(AMOUNT_MARK, " "));
  const withoutVerb = tidy(withoutAmount.replace(LEADING_VERB, ""));
  const withoutLinks = withoutVerb.replace(LEADING_LINK, "").replace(TRAILING_LINK, "");
  return tidy(withoutLinks.replace(/^[\s,.:;-]+|[\s,:;-]+$/g, ""));
}

/** Reads a line such as "spent 1,200 on taxi yesterday". `today` is the user's own day. */
export function readQuickAdd(line: string, currency: string, today: CalendarDate): QuickEntry {
  // Days first, so the 20 in "20 dec" is not taken for an amount.
  const { dates, rest: withoutDates } = takeDates(tidy(line), today);
  const { amount, rest } = takeAmount(tidy(withoutDates), currency);
  const text = tidy(rest);
  const [date = null] = dates;
  const isDateUnclear = dates.length > 1;
  return {
    type: readType(text),
    amount,
    date: isDateUnclear ? null : date,
    note: toNote(text),
    unclear: [
      ...(amount === null ? (["amount"] as const) : []),
      ...(isDateUnclear ? (["date"] as const) : []),
    ],
  };
}
