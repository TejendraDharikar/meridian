import type { Metric, MetricEntry } from "@/features/metrics/types";
import { problem, USER } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";
import { makeEntry, makeMetric } from "./metric-fixtures";

const METRIC_PATH = /^\/v1\/metrics\/([^/]+)$/;
const ENTRIES_PATH = /^\/v1\/metrics\/([^/]+)\/entries$/;
const ENTRY_PATH = /^\/v1\/metrics\/([^/]+)\/entries\/([^/]+)$/;
const NO_CONTENT = 204;

/**
 * A server holding metrics and their values that remembers changes. `override` answers a request
 * first; return undefined to let the server answer.
 */
export function createFakeMetrics(
  initial: { metrics?: Metric[]; entries?: MetricEntry[] },
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  const metrics = new Map(initial.metrics?.map((metric) => [metric.id, metric]));
  let entries = [...(initial.entries ?? [])];

  const answerMetrics = (request: SentRequest): Response | undefined => {
    if (request.path === "/v1/metrics") {
      if (request.method === "GET") return json({ items: [...metrics.values()], nextCursor: null });
      const metric = makeMetric({ unit: null, ...(JSON.parse(request.body) as Partial<Metric>) });
      const isTaken = [...metrics.values()].some(({ name }) => name === metric.name);
      if (isTaken) return problem(409, "Conflict", "That name is taken.");
      metrics.set(metric.id, metric);
      return json(metric, 201);
    }
    const metric = metrics.get(METRIC_PATH.exec(request.path)?.[1] ?? "");
    if (!metric) return undefined;
    if (request.method === "DELETE") {
      metrics.delete(metric.id);
      return new Response(null, { status: NO_CONTENT });
    }
    const changed = { ...metric, ...(JSON.parse(request.body) as Partial<Metric>) };
    metrics.set(metric.id, changed);
    return json(changed);
  };

  const answerEntries = (request: SentRequest): Response | undefined => {
    const listedId = ENTRIES_PATH.exec(request.path)?.[1];
    if (listedId !== undefined) {
      const items = entries.filter(({ metricId }) => metricId === listedId);
      return json({ items, nextCursor: null });
    }
    const [, metricId, date] = ENTRY_PATH.exec(request.path) ?? [];
    if (metricId === undefined || date === undefined) return undefined;
    entries = entries.filter((entry) => entry.metricId !== metricId || entry.date !== date);
    if (request.method === "DELETE") return new Response(null, { status: NO_CONTENT });
    const { value } = JSON.parse(request.body) as Pick<MetricEntry, "value">;
    const saved = makeEntry({ metricId, date, value });
    entries = [...entries, saved].sort((a, b) => (a.date < b.date ? -1 : 1));
    return json(saved);
  };

  const answer = (request: SentRequest): Response => {
    const found =
      override(request) ??
      (request.path === "/v1/me" ? json(USER) : undefined) ??
      answerEntries(request) ??
      answerMetrics(request);
    if (!found) throw new Error(`Unexpected ${request.method} ${request.path}`);
    return found;
  };

  /** Every value as [date, value], oldest first. */
  const values = () => entries.map(({ date, value }) => [date, value] as const);
  return { answer, metrics, values };
}
