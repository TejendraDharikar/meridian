import type { components } from "@meridian/contract";
import { z } from "zod";
import {
  currentPasswordField,
  displayNameField,
  emailField,
  newPasswordField,
  verifyCodeFormSchema,
} from "@/features/auth/schemas";

type Schemas = components["schemas"];

// `satisfies` makes the build fail if a form ever drifts from the contract's request type.
export const nameFormSchema = z.object({
  displayName: displayNameField,
}) satisfies z.ZodType<Required<Pick<Schemas["UpdateUserRequest"], "displayName">>>;

export const changePasswordFormSchema = z.object({
  currentPassword: currentPasswordField,
  newPassword: newPasswordField,
}) satisfies z.ZodType<Schemas["ChangePasswordRequest"]>;

export const changeEmailFormSchema = z.object({
  newEmail: emailField,
  currentPassword: currentPasswordField,
}) satisfies z.ZodType<Schemas["ChangeEmailRequest"]>;

/** Step 2 only types the code; the new email comes from step 1. */
export const confirmEmailFormSchema = verifyCodeFormSchema;

export const deleteAccountFormSchema = z.object({
  password: currentPasswordField,
}) satisfies z.ZodType<Schemas["DeleteAccountRequest"]>;

export type NameFormValues = z.infer<typeof nameFormSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;
export type ChangeEmailFormValues = z.infer<typeof changeEmailFormSchema>;
export type DeleteAccountFormValues = z.infer<typeof deleteAccountFormSchema>;
