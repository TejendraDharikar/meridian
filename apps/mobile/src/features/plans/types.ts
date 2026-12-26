// Copied from apps/web/src/features/plans/types.ts. Keep the two the same; share them on a third copy.

import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Plan = Schemas["Plan"];
export type PlanStatus = Schemas["PlanStatus"];
