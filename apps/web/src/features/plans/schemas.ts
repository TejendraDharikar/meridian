import { z } from "zod";
import { isCalendarDate } from "@/lib/calendar-date";

// Mirror PlanTitle and PlanDescription in openapi.yaml; the API enforces them too.
const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 2000;

export const planFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Enter a title")
      .max(MAX_TITLE_LENGTH, `Use at most ${String(MAX_TITLE_LENGTH)} characters`),
    startDate: z.string().refine(isCalendarDate, "Enter a start date"),
    endDate: z.string().refine(isCalendarDate, "Enter an end date"),
    description: z
      .string()
      .max(MAX_DESCRIPTION_LENGTH, `Use at most ${String(MAX_DESCRIPTION_LENGTH)} characters`),
  })
  // Calendar dates compare correctly as YYYY-MM-DD strings.
  .refine((plan) => plan.endDate >= plan.startDate, {
    path: ["endDate"],
    error: "Choose an end date on or after the start date",
  });

export type PlanFormValues = z.infer<typeof planFormSchema>;
