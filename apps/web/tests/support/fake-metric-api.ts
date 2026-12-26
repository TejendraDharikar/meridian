import { http, HttpResponse } from "msw";
import type { Metric, MetricEntry } from "@/features/metrics/types";
import { apiUrl } from "./api-url";
import { PROBLEM_HEADERS, problem, TEST_USER } from "./fixtures";
import { makeEntry, makeMetric } from "./metric-fixtures";
import { server } from "./msw-server";

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readString(body: unknown, key: string): string | undefined {
  return isObject(body) && typeof body[key] === "string" ? body[key] : undefined;
}

function readNumber(body: unknown, key: string): number | null {
  return isObject(body) && typeof body[key] === "number" ? body[key] : null;
}

/** A goal side from a PATCH body: missing keeps the saved value, null removes it. */
function readGoalChange(body: unknown, key: "goalMin" | "goalMax", saved: number | null) {
  return isObject(body) && key in body ? readNumber(body, key) : saved;
}

function notFound() {
  return HttpResponse.json(problem(404, "Not Found"), { status: 404, headers: PROBLEM_HEADERS });
}

function byDate(a: MetricEntry, b: MetricEntry): number {
  return a.date < b.date ? -1 : 1;
}

/**
 * MSW handlers that behave like /v1/metrics over in-memory lists: names are unique ignoring case,
 * entries are one per day and filtered by `from`/`to`. Everything fits in one page.
 */
export function useFakeMetricApi({
  metrics = [],
  entries = [],
}: {
  metrics?: Metric[];
  entries?: MetricEntry[];
}) {
  const state = { metrics: [...metrics], entries: [...entries] };
  const requests: RecordedRequest[] = [];
  const record = async (request: Request): Promise<unknown> => {
    const hasBody = request.method !== "GET" && request.method !== "DELETE";
    const body: unknown = hasBody ? await request.json() : undefined;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body });
    return body;
  };
  const findMetric = (id: unknown) => state.metrics.find((metric) => metric.id === id);
  const isTaken = (name: string, exceptId?: string) =>
    state.metrics.some(
      (metric) => metric.name.toLowerCase() === name.toLowerCase() && metric.id !== exceptId,
    );
  const conflict = () =>
    HttpResponse.json(problem(409, "Conflict", { detail: "Duplicate name" }), {
      status: 409,
      headers: PROBLEM_HEADERS,
    });

  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)),
    http.get(apiUrl("/v1/metrics"), () =>
      HttpResponse.json({
        items: [...state.metrics].sort((a, b) => a.name.localeCompare(b.name)),
        nextCursor: null,
      }),
    ),
    http.post(apiUrl("/v1/metrics"), async ({ request }) => {
      const body = await record(request);
      const name = readString(body, "name") ?? "";
      if (isTaken(name)) return conflict();
      const created = makeMetric({
        name,
        unit: readString(body, "unit") ?? null,
        goalMin: readNumber(body, "goalMin"),
        goalMax: readNumber(body, "goalMax"),
      });
      state.metrics.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(apiUrl("/v1/metrics/:metricId"), async ({ request, params }) => {
      const body = await record(request);
      const metric = findMetric(params.metricId);
      if (!metric) return notFound();
      const name = readString(body, "name") ?? metric.name;
      if (isTaken(name, metric.id)) return conflict();
      const unit =
        isObject(body) && "unit" in body ? (readString(body, "unit") ?? null) : metric.unit;
      const updated = {
        ...metric,
        name,
        unit,
        goalMin: readGoalChange(body, "goalMin", metric.goalMin),
        goalMax: readGoalChange(body, "goalMax", metric.goalMax),
      };
      state.metrics = state.metrics.map((item) => (item.id === metric.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/metrics/:metricId"), async ({ request, params }) => {
      await record(request);
      if (!findMetric(params.metricId)) return notFound();
      state.metrics = state.metrics.filter((metric) => metric.id !== params.metricId);
      state.entries = state.entries.filter((entry) => entry.metricId !== params.metricId);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/v1/metrics/:metricId/entries"), ({ request, params }) => {
      const query = new URL(request.url).searchParams;
      const from = query.get("from") ?? "0000-01-01";
      const to = query.get("to") ?? "9999-12-31";
      const items = state.entries
        .filter((entry) => entry.metricId === params.metricId)
        .filter((entry) => entry.date >= from && entry.date <= to)
        .sort(byDate);
      return HttpResponse.json({ items, nextCursor: null });
    }),
    http.put(apiUrl("/v1/metrics/:metricId/entries/:date"), async ({ request, params }) => {
      const body = await record(request);
      const metricId = String(params.metricId);
      const date = String(params.date);
      const value = isObject(body) && typeof body.value === "number" ? body.value : 0;
      const existing = state.entries.find((e) => e.metricId === metricId && e.date === date);
      const saved = existing ? { ...existing, value } : makeEntry({ metricId, date, value });
      state.entries = [...state.entries.filter((e) => e !== existing), saved];
      return HttpResponse.json(saved);
    }),
    http.delete(apiUrl("/v1/metrics/:metricId/entries/:date"), async ({ request, params }) => {
      await record(request);
      const before = state.entries.length;
      state.entries = state.entries.filter(
        (e) => !(e.metricId === params.metricId && e.date === params.date),
      );
      return state.entries.length < before ? new HttpResponse(null, { status: 204 }) : notFound();
    }),
  );

  return { state, requests };
}
