"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage } from "@/lib/problem";
import { useUpdateCurrentUser } from "../api/use-update-current-user";
import { nameFormSchema, type NameFormValues } from "../account-schemas";
import type { AccountFormProps } from "./account-row";

/** Renames the account; the name shows in the header and Settings. */
export function NameForm({
  displayName,
  onDone,
  onCancel,
}: AccountFormProps & { displayName: string }) {
  const updateUser = useUpdateCurrentUser();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NameFormValues>({
    resolver: zodResolver(nameFormSchema),
    defaultValues: { displayName },
  });

  const onSubmit = handleSubmit((values) => {
    updateUser.mutate(
      { body: values },
      {
        onSuccess: () => {
          onDone("Name saved.");
        },
      },
    );
  });

  return (
    <form
      aria-label="Change name"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {updateUser.isError ? (
        <FormAlert>
          {getProblemMessage(updateUser.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
      <TextField
        label="Name"
        autoComplete="name"
        error={errors.displayName?.message}
        {...register("displayName")}
      />
      <FormButtons isPending={updateUser.isPending} submitLabel="Save name" onCancel={onCancel} />
    </form>
  );
}

/** Save and Cancel, the same in every account form. */
export function FormButtons({
  isPending,
  submitLabel,
  onCancel,
}: Readonly<{ isPending: boolean; submitLabel: string; onCancel: () => void }>) {
  return (
    <div className="flex flex-wrap gap-3">
      <Button type="submit" isPending={isPending} pendingLabel="Saving…">
        {submitLabel}
      </Button>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
