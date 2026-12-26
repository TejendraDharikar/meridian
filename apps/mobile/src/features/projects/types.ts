// Copied from apps/web/src/features/projects/types.ts. Keep the two the same; share them on a third copy.

import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type Project = Schemas["Project"];
export type ProjectStatus = Schemas["ProjectStatus"];
