// Copied from apps/web/src/features/metrics/types.ts. Keep the two the same; share them on a third copy.

import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Metric = Schemas["Metric"];
export type MetricEntry = Schemas["MetricEntry"];
