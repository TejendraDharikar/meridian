import type { components } from "@meridian/contract";
import { z } from "zod";

// Mirror ActivityTitle and ActivityMinutes in openapi.yaml, like the website's form; the API
// enforces them too.
const MAX_TITLE_LENGTH = 120;
const MAX_MINUTES = 1440;
const WHOLE_NUMBER = /^\d+$/;
/** An empty minutes field means none were spent, as on a quick to-do. */
const NO_MINUTES = 0;

/** Title and minutes as typed; minutes arrive as text from the number pad. */
export const addActivityFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(MAX_TITLE_LENGTH, `Use at most ${String(MAX_TITLE_LENGTH)} characters`),
  minutes: z
    .string()
    .trim()
    .refine((text) => text === "" || WHOLE_NUMBER.test(text), "Enter whole minutes, like 30")
    .transform((text) => (text === "" ? NO_MINUTES : Number(text)))
    .pipe(z.number().max(MAX_MINUTES, `A day has at most ${String(MAX_MINUTES)} minutes`)),
}) satisfies z.ZodType<
  Pick<components["schemas"]["CreateActivityRequest"], "title" | "minutes">,
  { title: string; minutes: string }
>;

export type AddActivityValues = z.output<typeof addActivityFormSchema>;
