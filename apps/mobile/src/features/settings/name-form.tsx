import { useState } from "react";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { requestErrorMessage } from "@/lib/problem";
import { nameFormSchema } from "./account-schemas";
import type { SettingFormProps } from "./setting-row";
import { useUpdateMe } from "./use-account";

const SAVE_FAILED = "Could not save your name. Please try again.";

/** Changes the name the app greets you with. */
export function NameForm({
  displayName: savedName,
  onDone,
  onCancel,
}: Readonly<SettingFormProps & { displayName: string }>) {
  const updateMe = useUpdateMe();
  const [displayName, setDisplayName] = useState(savedName);
  const [formErrors, setFormErrors] = useState<FieldErrors>({});

  const submit = () => {
    const checked = checkForm(nameFormSchema, { displayName });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    updateMe.mutate(checked.values, {
      onSuccess: () => {
        onDone("Name saved.");
      },
    });
  };

  return (
    <>
      {updateMe.isError ? (
        <Notice message={requestErrorMessage(updateMe.error, SAVE_FAILED)} />
      ) : null}
      <TextField
        label="Your name"
        value={displayName}
        onChangeText={setDisplayName}
        error={formErrors.displayName}
        autoComplete="name"
        onSubmitEditing={submit}
      />
      <Button
        label="Save name"
        pendingLabel="Saving…"
        isPending={updateMe.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </>
  );
}
