import type { components } from "@meridian/contract";
import { todayInTimeZone } from "@/lib/dates";

type Activity = components["schemas"]["Activity"];

export const USER: components["schemas"]["User"] = {
  id: "0199d5b2-6c7a-7f00-8000-000000000001",
  email: "sita@example.com",
  displayName: "Sita",
  timeZone: "Asia/Kathmandu",
  currency: "NPR",
  createdAt: "2026-01-01T00:00:00.000Z",
};

let nextActivity = 1;

/** An activity on the user's today, unless told otherwise. */
export function makeActivity(overrides: Partial<Activity> = {}): Activity {
  const id = `0199d5b2-6c7a-7f00-8000-${String(nextActivity++).padStart(12, "0")}`;
  return {
    id,
    date: todayInTimeZone(USER.timeZone),
    title: "Run",
    categoryId: null,
    minutes: 30,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt: "2026-12-12T01:00:00.000Z",
    updatedAt: "2026-12-12T01:00:00.000Z",
    ...overrides,
  };
}

/** An RFC 7807 problem answer, as the API sends it. */
export function problem(
  status: number,
  title: string,
  detail: string,
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify({ type: "about:blank", status, title, detail }), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}

type Transaction = components["schemas"]["Transaction"];
type Category = components["schemas"]["Category"];

let nextTransaction = 1;

export function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  const id = `0199d5b2-6c7a-7f00-9000-${String(nextTransaction++).padStart(12, "0")}`;
  return {
    id,
    type: "EXPENSE",
    amountMinor: 45_000,
    currency: "NPR",
    date: "2026-12-12",
    categoryId: null,
    note: null,
    recurringTransactionId: null,
    createdAt: "2026-12-12T01:00:00.000Z",
    updatedAt: "2026-12-12T01:00:00.000Z",
    ...overrides,
  };
}

let nextCategory = 1;

export function makeCategory(overrides: Partial<Category> = {}): Category {
  const id = `0199d5b2-6c7a-7f00-a000-${String(nextCategory++).padStart(12, "0")}`;
  return {
    id,
    kind: "EXPENSE",
    name: "Food",
    color: "#0e7c86",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}
