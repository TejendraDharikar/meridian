import { useState } from "react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextField } from "@/components/text-field";
import { checkForm, type FieldErrors } from "@/lib/forms";
import { getBodyFieldErrors, requestErrorMessage } from "@/lib/problem";
import { COLUMN_LABELS, PROJECT_STATUSES } from "./board";
import { MAX_DESCRIPTION_LENGTH, MAX_TITLE_LENGTH, projectFormSchema } from "./schemas";
import type { Project, ProjectStatus } from "./types";
import { useCreateProject, useUpdateProject } from "./use-projects";

const SAVE_FAILED = "Could not save the project. Please try again.";

const STATUS_CHOICES = PROJECT_STATUSES.map((value) => ({ value, label: COLUMN_LABELS[value] }));

interface ProjectFormProps {
  /** The project to edit; left out, the form adds one. */
  project?: Project;
  onClose: () => void;
}

/** Title and description of a project; a new one also gets a section. */
export function ProjectForm({ project, onClose }: Readonly<ProjectFormProps>) {
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const save = project ? updateProject : createProject;
  const [title, setTitle] = useState(project?.title ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [status, setStatus] = useState<ProjectStatus>("PENDING");
  const [formErrors, setFormErrors] = useState<FieldErrors>({});
  const serverErrors = getBodyFieldErrors(save.error);
  const errorFor = (field: string) => formErrors[field] ?? serverErrors.get(field);

  const submit = () => {
    const checked = checkForm(projectFormSchema, { title, description });
    setFormErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    const details = { title: checked.values.title };
    const text = checked.values.description.trim();
    if (project) {
      const body = { ...details, description: text === "" ? null : text };
      updateProject.mutate({ projectId: project.id, body }, { onSuccess: onClose });
    } else {
      const body = { ...details, status, ...(text === "" ? {} : { description: text }) };
      createProject.mutate(body, { onSuccess: onClose });
    }
  };

  return (
    <Card>
      <Heading size="card">{project ? `Edit ${project.title}` : "New project"}</Heading>
      <TextField
        label="Title"
        value={title}
        maxLength={MAX_TITLE_LENGTH}
        onChangeText={setTitle}
        error={errorFor("title")}
      />
      <TextField
        label="Description (optional)"
        value={description}
        maxLength={MAX_DESCRIPTION_LENGTH}
        multiline
        onChangeText={setDescription}
        error={errorFor("description")}
      />
      {project ? null : (
        <ChoiceGroup label="Section" choices={STATUS_CHOICES} value={status} onChange={setStatus} />
      )}
      {save.isError && serverErrors.size === 0 ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <Button
        label="Save project"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}
