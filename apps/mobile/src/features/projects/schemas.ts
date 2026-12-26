// Copied from apps/web/src/features/projects/schemas.ts. Keep the two the same; share them on a third copy.

import { z } from "zod";

// Mirror ProjectTitle and ProjectDescription in openapi.yaml; the API enforces them too.
export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 2000;

export const projectFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(MAX_TITLE_LENGTH, `Use at most ${String(MAX_TITLE_LENGTH)} characters`),
  description: z
    .string()
    .max(MAX_DESCRIPTION_LENGTH, `Use at most ${String(MAX_DESCRIPTION_LENGTH)} characters`),
});
