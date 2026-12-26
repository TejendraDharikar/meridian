import type { components } from "@meridian/contract";
import type { RecurringTransaction } from "@/features/money/types";
import { problem, USER } from "./api-data";
import { json, readFields, type SentRequest } from "./fake-fetch";

type CreateRequest = components["schemas"]["CreateRecurringTransactionRequest"];

const RULES_PATH = "/v1/recurring-transactions";
const RULE_PATH = /^\/v1\/recurring-transactions\/([^/]+)(?:\/(pause|resume))?$/;

let nextRule = 1;

export function makeRule(overrides: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: `0199d5b2-6c7a-7f00-c000-${String(nextRule++).padStart(12, "0")}`,
    type: "EXPENSE",
    amountMinor: 2_500_000,
    currency: USER.currency,
    categoryId: null,
    note: null,
    frequency: "MONTHLY",
    startDate: "2026-09-01",
    endDate: null,
    nextDate: "2030-01-01",
    status: "ACTIVE",
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}

/** Repeating payments that remember changes. `applyDue` records what is due; it says how many. */
export function createFakeRecurring(
  initial: readonly RecurringTransaction[],
  applyDue: () => number,
) {
  const saved = new Map(initial.map((rule) => [rule.id, rule]));

  const save = (rule: RecurringTransaction, status = 200): Response => {
    saved.set(rule.id, rule);
    return json(rule, status);
  };

  /** Undefined for a request that is not about repeating payments. */
  const answer = ({ method, path, body }: SentRequest): Response | undefined => {
    if (path === `${RULES_PATH}/apply-due`) {
      return json({ recorded: applyDue() });
    }
    if (path === RULES_PATH) {
      if (method === "GET") return json({ items: [...saved.values()] });
      const fields = JSON.parse(body) as CreateRequest;
      return save(makeRule({ ...fields, nextDate: fields.startDate }), 201);
    }
    const [, id, action] = RULE_PATH.exec(path) ?? [];
    if (id === undefined) return undefined;
    const rule = saved.get(id);
    if (!rule) return problem(404, "Not Found", "No such repeating payment.");
    if (action) return save({ ...rule, status: action === "pause" ? "PAUSED" : "ACTIVE" });
    if (method === "DELETE") {
      saved.delete(id);
      return new Response(null, { status: 204 });
    }
    return save({ ...rule, ...readFields(body) });
  };

  return { answer, saved };
}
