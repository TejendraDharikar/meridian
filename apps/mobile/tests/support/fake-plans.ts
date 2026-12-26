import type { Plan } from "@/features/plans/types";
import { problem, USER } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";
import { makePlan } from "./plan-fixtures";

const PLAN_PATH = /^\/v1\/plans\/([^/]+)$/;
const NO_CONTENT = 204;

/**
 * A server holding plans that remembers changes. `override` answers a request first; return
 * undefined to let the server answer.
 */
export function createFakePlans(
  initial: Plan[],
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  const plans = new Map(initial.map((plan) => [plan.id, plan]));

  const answerPlans = (request: SentRequest): Response => {
    if (request.path === "/v1/plans") {
      if (request.method === "GET") return json({ items: [...plans.values()], nextCursor: null });
      const plan = makePlan(JSON.parse(request.body) as Partial<Plan>);
      plans.set(plan.id, plan);
      return json(plan, 201);
    }
    const plan = plans.get(PLAN_PATH.exec(request.path)?.[1] ?? "");
    if (!plan) return problem(404, "Not Found", "No such plan.");
    if (request.method === "DELETE") {
      plans.delete(plan.id);
      return new Response(null, { status: NO_CONTENT });
    }
    const { isCompleted, ...fields } = JSON.parse(request.body) as Partial<Plan> & {
      isCompleted?: boolean;
    };
    const completedAt = isCompleted ? "2026-11-28T06:00:00.000Z" : null;
    const changed = {
      ...plan,
      ...fields,
      ...(isCompleted === undefined ? {} : { completedAt }),
    };
    plans.set(plan.id, changed);
    return json(changed);
  };

  const answer = (request: SentRequest): Response =>
    override(request) ?? (request.path === "/v1/me" ? json(USER) : answerPlans(request));
  return { answer, plans };
}
