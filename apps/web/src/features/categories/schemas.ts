import { z } from "zod";

// Mirrors CategoryName in openapi.yaml; the API enforces it too.
export const MAX_CATEGORY_NAME_LENGTH = 50;

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name")
    .max(MAX_CATEGORY_NAME_LENGTH, `Use at most ${String(MAX_CATEGORY_NAME_LENGTH)} characters`),
  color: z.string(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
