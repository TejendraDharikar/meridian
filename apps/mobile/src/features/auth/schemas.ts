import type { components } from "@meridian/contract";
import { z } from "zod";

// The website's checks (apps/web/src/features/auth/schemas.ts), mirroring the contract's Password,
// DisplayName and VerificationCode; the API enforces them too. `satisfies` fails the build if a
// form drifts from the contract's request.

type Schemas = components["schemas"];

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MAX_DISPLAY_NAME_LENGTH = 80;
export const CODE_LENGTH = 6;
const CODE_PATTERN = /^\d{6}$/;

export const emailField = z.string().trim().pipe(z.email("Enter a valid email address"));

/** An existing password is only checked by the API, so older rules never lock anyone out. */
export const currentPasswordField = z.string().min(1, "Enter your password");

export const newPasswordField = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${String(MIN_PASSWORD_LENGTH)} characters`)
  .max(MAX_PASSWORD_LENGTH, `Use at most ${String(MAX_PASSWORD_LENGTH)} characters`);

export const displayNameField = z
  .string()
  .trim()
  .min(1, "Enter your name")
  .max(MAX_DISPLAY_NAME_LENGTH, `Use at most ${String(MAX_DISPLAY_NAME_LENGTH)} characters`);

export const loginFormSchema = z.object({
  email: emailField,
  password: currentPasswordField,
}) satisfies z.ZodType<Schemas["LoginRequest"]>;

export const registerFormSchema = z.object({
  displayName: displayNameField,
  email: emailField,
}) satisfies z.ZodType<Schemas["RegisterRequest"]>;

export const emailFormSchema = z.object({
  email: emailField,
}) satisfies z.ZodType<Schemas["EmailOnlyRequest"]>;

/** Only the code is typed; the email comes from the previous step. */
export const codeFormSchema = z.object({
  code: z.string().trim().regex(CODE_PATTERN, "Enter the 6-digit code from the email"),
}) satisfies z.ZodType<Pick<Schemas["VerifyCodeRequest"], "code">>;

export const newPasswordFormSchema = z.object({
  password: newPasswordField,
}) satisfies z.ZodType<Pick<Schemas["ChoosePasswordRequest"], "password">>;
