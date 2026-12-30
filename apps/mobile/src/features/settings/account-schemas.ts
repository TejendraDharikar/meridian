import type { components } from "@meridian/contract";
import { z } from "zod";
import {
  currentPasswordField,
  displayNameField,
  emailField,
  newPasswordField,
} from "@/features/auth/schemas";

// Copied from apps/web/src/features/settings/account-schemas.ts. Keep the two the same; share them
// on a third copy. `satisfies` fails the build if a form drifts from the contract's request.

type Schemas = components["schemas"];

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

export const deleteAccountFormSchema = z.object({
  password: currentPasswordField,
}) satisfies z.ZodType<Schemas["DeleteAccountRequest"]>;
