"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextAreaField } from "@/components/ui/text-area-field";
import { TextField } from "@/components/ui/text-field";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";
import { useUpdateProject } from "../api/use-project-mutations";
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  projectFormSchema,
  type ProjectFormValues,
} from "../schemas";
import type { Project } from "../types";

interface ProjectFormProps {
  project: Project;
  onClose: () => void;
}

/** Edits a card's title and notes in place. Moving between columns happens by dragging. */
export function ProjectForm({ project, onClose }: ProjectFormProps) {
  const updateProject = useUpdateProject();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: { title: project.title, description: project.description ?? "" },
  });

  const onSubmit = handleSubmit((values) => {
    const description = values.description.trim();
    updateProject.mutate(
      {
        params: { path: { projectId: project.id } },
        body: { title: values.title, description: description || null },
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
      aria-label={`Edit ${project.title}`}
      onSubmit={(event) => void onSubmit(event)}
      noValidate
      className="flex flex-col gap-3"
    >
      {updateProject.isError && getBodyFieldErrors(updateProject.error).size === 0 ? (
        <FormAlert>
          {getProblemMessage(updateProject.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
      <TextField
        label="Title"
        maxLength={MAX_TITLE_LENGTH}
        error={errors.title?.message}
        {...register("title")}
      />
      <TextAreaField
        label="Notes (optional)"
        maxLength={MAX_DESCRIPTION_LENGTH}
        error={errors.description?.message}
        {...register("description")}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          className="px-4 text-sm"
          isPending={updateProject.isPending}
          pendingLabel="Saving…"
        >
          Save
        </Button>
        <Button variant="secondary" className="px-4 text-sm" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
