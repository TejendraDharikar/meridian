import { TextField } from "@/components/text-field";
import type { ComponentProps } from "react";

export const WRONG_PASSWORD = "That password is incorrect.";

type PasswordFieldProps = Pick<
  ComponentProps<typeof TextField>,
  "label" | "value" | "onChangeText" | "error" | "onSubmitEditing"
>;

/** The account's present password, which proves that its owner is holding the phone. */
export function CurrentPasswordField(props: Readonly<PasswordFieldProps>) {
  return (
    <TextField
      {...props}
      secureTextEntry
      autoComplete="current-password"
      textContentType="password"
    />
  );
}
