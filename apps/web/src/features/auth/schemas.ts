import type { components } from "@meridian/contract";
import { z } from "zod";

type Schemas = components["schemas"];

// Mirror the Password and VerificationCode schemas in openapi.yaml; the API enforces them too.
const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MAX_DISPLAY_NAME_LENGTH = 80;
const CODE_PATTERN = /^\d{6}$/;

/** Shared with the account forms in Settings, so every form checks these the same way. */
export const emailField = z.email("Enter a valid email address");

export const newPasswordField = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, `Use at most ${MAX_PASSWORD_LENGTH} characters`);

export const displayNameField = z
  .string()
  .trim()
  .min(1, "Enter your name")
  .max(MAX_DISPLAY_NAME_LENGTH, `Use at most ${MAX_DISPLAY_NAME_LENGTH} characters`);

export const currentPasswordField = z.string().min(1, "Enter your password");

// `satisfies` makes the build fail if a form ever drifts from the contract's request type.
export const loginFormSchema = z.object({
  email: emailField,
  password: currentPasswordField,
}) satisfies z.ZodType<Schemas["LoginRequest"]>;

export const registerFormSchema = z.object({
  displayName: displayNameField,
  email: emailField,
}) satisfies z.ZodType<Schemas["RegisterRequest"]>;

/** Only the code is typed; the email comes from the previous step (ADR 0014). */
export const verifyCodeFormSchema = z.object({
  code: z.string().trim().regex(CODE_PATTERN, "Enter the 6-digit code from the email"),
}) satisfies z.ZodType<Pick<Schemas["VerifyCodeRequest"], "code">>;

export const choosePasswordFormSchema = z.object({
  password: newPasswordField,
}) satisfies z.ZodType<Schemas["ChoosePasswordRequest"]>;

export const forgotPasswordFormSchema = z.object({
  email: emailField,
}) satisfies z.ZodType<Schemas["EmailOnlyRequest"]>;

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
export type VerifyCodeFormValues = z.infer<typeof verifyCodeFormSchema>;
export type ChoosePasswordFormValues = z.infer<typeof choosePasswordFormSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordFormSchema>;
