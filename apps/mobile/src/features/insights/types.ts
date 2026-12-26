import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Insights = Schemas["Insights"];
export type InsightPeriod = Insights["period"];
export type InsightTotals = Schemas["InsightTotals"];
export type MetricInsight = Insights["metrics"][number];
