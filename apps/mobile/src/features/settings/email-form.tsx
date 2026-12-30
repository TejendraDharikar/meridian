import type { components } from "@meridian/contract";
import { useState } from "react";
import type { SettingFormProps } from "./setting-row";
import { ConfirmEmailForm } from "./confirm-email-form";
import { RequestEmailForm } from "./request-email-form";

/** What step 1 asked for, kept so that "Send a new code" need not ask for the password again. */
export type EmailChange = components["schemas"]["ChangeEmailRequest"];

/**
 * Two steps: the new address and the password, then the code sent to that address. Nothing
 * changes until the code is right.
 */
export function EmailForm({ onDone, onCancel }: Readonly<SettingFormProps>) {
  const [change, setChange] = useState<EmailChange>();
  return change ? (
    <ConfirmEmailForm change={change} onDone={onDone} onCancel={onCancel} />
  ) : (
    <RequestEmailForm onSent={setChange} onCancel={onCancel} />
  );
}
