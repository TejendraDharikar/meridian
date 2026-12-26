import type { Schemas } from "../http/contract-types.js";
import type { MetricEntryRecord, MetricRecord } from "../repositories/metric.repository.js";

export function toMetricResponse(metric: MetricRecord): Schemas["Metric"] {
  return {
    id: metric.id,
    name: metric.name,
    unit: metric.unit,
    goalMin: metric.goalMin,
    goalMax: metric.goalMax,
    createdAt: metric.createdAt.toISOString(),
    updatedAt: metric.updatedAt.toISOString(),
  };
}

export function toMetricEntryResponse(entry: MetricEntryRecord): Schemas["MetricEntry"] {
  return {
    id: entry.id,
    metricId: entry.metricId,
    date: entry.date,
    value: entry.value,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}
