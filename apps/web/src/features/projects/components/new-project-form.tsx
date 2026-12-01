"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/text-area-field";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useCreateProject } from "../api/use-project-mutations";
import { COLUMN_LABELS, PROJECT_STATUSES } from "../board";
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, projectFormSchema } from "../schemas";

const newProjectSchema = projectFormSchema.extend({
  status: z.enum(["PENDING", "ONGOING", "DONE"]),
});

type NewProjectValues = z.infer<typeof newProjectSchema>;

const DEFAULT_VALUES: NewProjectValues = { title: "", description: "", status: "PENDING" };

/** The one place to add a project: it lands at the end of the chosen column (Pending by default). */
export function NewProjectForm({ onClose }: Readonly<{ onClose: () => void }>) {
  const createProject = useCreateProject();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewProjectValues>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const onSubmit = handleSubmit((values) => {
    const description = values.description.trim();
    createProject.mutate(
      {
        body: {
          title: values.title,
          status: values.status,
          ...(description ? { description } : {}),
        },
      },
      {
        onSuccess: onClose,
        onError: (error) => {
          const titleError = getBodyFieldErrors(error).get("title");
          if (titleError) setError("title", { message: titleError });
        },
      },
    );
  });

  return (
    <form
      aria-label="Add a project"
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-4"
    >
      {createProject.isError && getBodyFieldErrors(createProject.error).size === 0 ? (
        <FormAlert>
          {getProblemMessage(createProject.error, "Could not add the project. Please try again.")}
        </FormAlert>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <TextField
          label="Title"
          maxLength={MAX_TITLE_LENGTH}
          placeholder="Write the README"
          autoFocus
          error={errors.title?.message}
          {...register("title")}
        />
        <SelectField label="Column" {...register("status")}>
          {PROJECT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {COLUMN_LABELS[status]}
            </option>
          ))}
        </SelectField>
      </div>
      <TextAreaField
        label="Notes (optional)"
        maxLength={MAX_DESCRIPTION_LENGTH}
        error={errors.description?.message}
        {...register("description")}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={createProject.isPending} pendingLabel="Adding…">
          Add project
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
