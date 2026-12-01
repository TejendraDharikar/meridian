import { z } from "zod";

// Mirror ActivityTitle and ActivityMinutes in openapi.yaml; the API enforces them too.
export const MAX_TITLE_LENGTH = 120;
export const MAX_MINUTES = 1440;

/** Pre-filled for new activities: a typical focused block. */
export const DEFAULT_ACTIVITY_MINUTES = 30;
/** Select value for "no category". */
export const NO_CATEGORY = "";

export const activityFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(MAX_TITLE_LENGTH, `Use at most ${String(MAX_TITLE_LENGTH)} characters`),
  minutes: z
    .number({ error: "Enter the minutes as a number" })
    .int("Use whole minutes")
    .min(0, "Minutes cannot be negative")
    .max(MAX_MINUTES, `A day has at most ${String(MAX_MINUTES)} minutes`),
  categoryId: z.string(),
});

export type ActivityFormValues = z.infer<typeof activityFormSchema>;

/** ISO days of the week, Monday first, as the API numbers them. */
export const ALL_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export const routineFormSchema = activityFormSchema.extend({
  weekdays: z.array(z.number().int().min(1).max(7)).min(1, "Choose at least one day"),
});

export type RoutineFormValues = z.infer<typeof routineFormSchema>;
