import { z } from "zod";
import { activityFormSchema } from "./activity-form-schema";

/** ISO days of the week, Monday first, as the API numbers them. */
export const ALL_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** What an activity has, its category, and the days it comes back on. */
export const routineFormSchema = activityFormSchema.extend({
  categoryId: z.string(),
  weekdays: z.array(z.number()).min(1, "Choose at least one day"),
});
