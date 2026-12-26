// Copied from apps/web/src/features/plans/schemas.ts. The dates come from a date
// picker here, so only their order is checked.

import { z } from "zod";

// Mirror PlanTitle and PlanDescription in openapi.yaml; the API enforces them too.
export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 2000;

export const planFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a title")
      .max(MAX_TITLE_LENGTH, `Use at most ${String(MAX_TITLE_LENGTH)} characters`),
    startDate: z.string(),
    endDate: z.string(),
    description: z
      .string()
      .max(MAX_DESCRIPTION_LENGTH, `Use at most ${String(MAX_DESCRIPTION_LENGTH)} characters`),
  })
  // Calendar dates compare correctly as YYYY-MM-DD strings.
  .refine((plan) => plan.endDate >= plan.startDate, {
    path: ["endDate"],
    error: "Choose an end date on or after the start date",
  });
