// Copied from apps/web/src/features/body/types.ts. Keep the two the same; share them on a third copy.

import type { components } from "@meridian/contract";

type Schemas = components["schemas"];

export type BodyProfile = Schemas["BodyProfile"];
export type Sex = Schemas["Sex"];
export type ActivityLevel = Schemas["ActivityLevel"];
