import type { Metric, MetricEntry } from "@/features/metrics/types";

let nextNumber = 1;

function nextId(): string {
  return `0194f0c2-0000-7000-8000-${String(nextNumber++).padStart(12, "0")}`;
}

export function makeMetric(overrides: Partial<Metric> = {}): Metric {
  return {
    id: nextId(),
    name: "Sleep",
    unit: "hours",
    goalMin: null,
    goalMax: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

export function makeEntry(overrides: Partial<MetricEntry> = {}): MetricEntry {
  return {
    id: nextId(),
    metricId: "metric",
    date: "2026-11-28",
    value: 7,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}
