import { http, HttpResponse } from "msw";
import type { Plan } from "@/features/plans/types";
import { apiUrl } from "./api-url";
import { TEST_USER } from "./fixtures";
import { makePlan } from "./plan-fixtures";
import { server } from "./msw-server";

const CURSOR_PATTERN = /^next-(\d+)$/;

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function badRequest() {
  return HttpResponse.json(
    { type: "about:blank", title: "Bad Request", status: 400 },
    { status: 400, headers: { "Content-Type": "application/problem+json" } },
  );
}

/**
 * MSW handlers that behave like /v1/plans over an in-memory list. Status is taken as given; a
 * completion toggle sets DONE, or IN_PROGRESS on reopen. Cursors look like `next-100`, and any other
 * cursor is refused like the real API does.
 */
export function useFakePlanApi({ plans = [] }: { plans?: Plan[] }) {
  const state = { plans: [...plans] };
  const requests: RecordedRequest[] = [];
  const record = async (request: Request): Promise<unknown> => {
    const hasBody = request.method === "POST" || request.method === "PATCH";
    const body: unknown = hasBody ? await request.json() : undefined;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body });
    return body;
  };

  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)),
    http.get(apiUrl("/v1/plans"), ({ request }) => {
      const params = new URL(request.url).searchParams;
      const cursor = params.get("cursor");
      const match = cursor === null ? null : CURSOR_PATTERN.exec(cursor);
      if (cursor !== null && !match) return badRequest();
      const start = Number(match?.[1] ?? "0");
      const limit = Number(params.get("limit") ?? "50");
      const sorted = [...state.plans].sort((a, b) => a.startDate.localeCompare(b.startDate));
      const end = start + limit;
      return HttpResponse.json({
        items: sorted.slice(start, end),
        nextCursor: end < sorted.length ? `next-${String(end)}` : null,
      });
    }),
    http.post(apiUrl("/v1/plans"), async ({ request }) => {
      const body = await record(request);
      const created = makePlan({ ...(isObject(body) ? body : {}), status: "UPCOMING" });
      state.plans.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(apiUrl("/v1/plans/:planId"), async ({ request, params }) => {
      const body = await record(request);
      const index = state.plans.findIndex((plan) => plan.id === params.planId);
      const existing = state.plans[index];
      if (!existing || !isObject(body)) return new HttpResponse(null, { status: 404 });
      const { isCompleted, ...fields } = body;
      const status =
        isCompleted === true ? "DONE" : isCompleted === false ? "IN_PROGRESS" : existing.status;
      const updated = { ...existing, ...fields, status };
      state.plans[index] = updated;
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/plans/:planId"), async ({ request, params }) => {
      await record(request);
      state.plans = state.plans.filter((plan) => plan.id !== params.planId);
      return new HttpResponse(null, { status: 204 });
    }),
  );

  return { state, requests };
}
