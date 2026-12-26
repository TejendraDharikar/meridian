import type { z } from "zod";

/** The first problem with each field, by field name. */
export type FieldErrors = Partial<Record<string, string>>;

export type FormCheck<Values> = { ok: true; values: Values } | { ok: false; errors: FieldErrors };

/** The form's cleaned values, or the first problem with each field. */
export function checkForm<Schema extends z.ZodObject>(
  schema: Schema,
  values: z.input<Schema>,
): FormCheck<z.output<Schema>> {
  const parsed = schema.safeParse(values);
  if (parsed.success) return { ok: true, values: parsed.data };
  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string") errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}
