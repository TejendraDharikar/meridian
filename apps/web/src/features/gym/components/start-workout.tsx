"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { LoadError } from "@/components/ui/load-error";
import { RowActions } from "@/components/ui/row-actions";
import { CARD_LIFT_CLASSES, CARD_TILT_DEGREES, tiltTowardsPointer } from "@/lib/tilt";
import { useDeleteTemplate, useWorkoutTemplates } from "../api/use-gym";
import { withUsualPlans } from "../exercise-plan";
import type { Exercise, WorkoutTemplate } from "../types";
import { formatPlan } from "../units";
import { TemplateForm } from "./template-form";

type OpenForm = { kind: "new" } | { kind: "edit" | "delete"; templateId: string };

interface TemplateCardProps {
  template: WorkoutTemplate;
  exercises: readonly { name: string; plan: string }[];
  onStart: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TemplateCard(props: TemplateCardProps) {
  const { template, exercises, onStart, onEdit, onDelete } = props;
  return (
    <div
      {...tiltTowardsPointer(CARD_TILT_DEGREES)}
      className={`tilt-3d flex h-full flex-col justify-between gap-2 rounded-2xl bg-background p-4 ${CARD_LIFT_CLASSES}`}
    >
      <div>
        <h3 className="font-display text-lg font-bold break-words">{template.name}</h3>
        {exercises.length === 0 ? (
          <p className="text-sm text-ink/75">No exercises left</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {exercises.map(({ name, plan }) => (
              <li key={name} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">{name}</span>
                <span className="shrink-0 font-semibold text-accent-strong tabular-nums">
                  {plan}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <Button className="px-4 text-sm" aria-label={`Start ${template.name}`} onClick={onStart}>
          Start
        </Button>
        <RowActions
          editLabel={`Edit ${template.name}`}
          deleteLabel={`Delete ${template.name}`}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
}

interface StartWorkoutProps {
  exercises: readonly Exercise[];
  /** Starts empty when no template is given. */
  onStart: (template?: WorkoutTemplate) => void;
}

/** Start from a template or with nothing, and manage the templates. */
export function StartWorkout({ exercises, onStart }: StartWorkoutProps) {
  const templates = useWorkoutTemplates();
  const deleteTemplate = useDeleteTemplate();
  const [open, setOpen] = useState<OpenForm | null>(null);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const close = () => {
    deleteTemplate.reset();
    setOpen(null);
  };

  const renderTemplate = (template: WorkoutTemplate) => {
    const openHere = open?.kind !== "new" && open?.templateId === template.id ? open.kind : null;
    if (openHere === "edit") {
      return <TemplateForm exercises={exercises} template={template} onClose={close} />;
    }
    if (openHere === "delete") {
      return (
        <div className="rounded-2xl bg-background p-4">
          <DeleteConfirmation
            label={`Delete ${template.name}?`}
            isPending={deleteTemplate.isPending}
            errorMessage={
              deleteTemplate.isError ? "Could not delete it. Please try again." : undefined
            }
            onConfirm={() => {
              deleteTemplate.mutate(
                { params: { path: { workoutTemplateId: template.id } } },
                { onSuccess: close },
              );
            }}
            onCancel={close}
          >
            Delete {template.name}? Workouts done with it stay.
          </DeleteConfirmation>
        </div>
      );
    }
    const complete = withUsualPlans(template, exerciseById);
    return (
      <TemplateCard
        template={template}
        exercises={complete.exercises.flatMap((planned) => {
          const exercise = exerciseById.get(planned.exerciseId);
          return exercise
            ? [{ name: exercise.name, plan: formatPlan(planned, exercise.kind) }]
            : [];
        })}
        onStart={() => {
          onStart(complete);
        }}
        onEdit={() => {
          setOpen({ kind: "edit", templateId: template.id });
        }}
        onDelete={() => {
          setOpen({ kind: "delete", templateId: template.id });
        }}
      />
    );
  };

  return (
    <section
      aria-labelledby="start-workout-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <h2 id="start-workout-heading" className="font-display text-xl font-bold">
        Ready to train?
      </h2>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => {
            onStart();
          }}
        >
          Start empty workout
        </Button>
        {open?.kind === "new" ? null : (
          <Button
            variant="secondary"
            onClick={() => {
              setOpen({ kind: "new" });
            }}
          >
            New template
          </Button>
        )}
      </div>
      {open?.kind === "new" ? <TemplateForm exercises={exercises} onClose={close} /> : null}
      {templates.isError ? (
        <LoadError onRetry={() => void templates.refetch()}>
          We could not load your templates.
        </LoadError>
      ) : null}
      {templates.data && templates.data.length > 0 ? (
        <ul aria-label="Templates" className="grid gap-3 sm:grid-cols-2">
          {templates.data.map((template) => (
            <li key={template.id}>{renderTemplate(template)}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
