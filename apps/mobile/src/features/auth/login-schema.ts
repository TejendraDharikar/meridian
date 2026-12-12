import type { components } from "@meridian/contract";
import { z } from "zod";

// The website's login checks (apps/web/src/features/auth/schemas.ts); the API enforces them too.
// `satisfies` fails the build if the form drifts from the contract's request.
export const loginFormSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address")),
  password: z.string().min(1, "Enter your password"),
}) satisfies z.ZodType<components["schemas"]["LoginRequest"]>;

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type LoginFieldErrors = Partial<Record<keyof LoginFormValues, string>>;

/** The form's values, or the first problem with each field. */
export function checkLoginForm(
  values: LoginFormValues,
): { ok: true; values: LoginFormValues } | { ok: false; errors: LoginFieldErrors } {
  const parsed = loginFormSchema.safeParse(values);
  if (parsed.success) return { ok: true, values: parsed.data };
  const errors: LoginFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if ((field === "email" || field === "password") && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { ok: false, errors };
}
