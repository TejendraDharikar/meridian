import { z } from "zod";

// The website's checks (apps/web/src/features/categories/schemas.ts). Mirrors CategoryName in
// openapi.yaml; the API enforces it too.
const MAX_NAME_LENGTH = 50;

export const categoryFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name")
    .max(MAX_NAME_LENGTH, `Use at most ${String(MAX_NAME_LENGTH)} characters`),
  color: z.string(),
});
