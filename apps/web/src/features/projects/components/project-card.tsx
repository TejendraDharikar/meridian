"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type CSSProperties, useState } from "react";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { getProblemMessage } from "@/lib/problem";
import { CARD_LIFT_CLASSES, CARD_TILT_DEGREES, tiltTowardsPointer } from "@/lib/tilt";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { useDeleteProject } from "../api/use-project-mutations";
import { COLUMN_LABELS, nextStatus } from "../board";
import { COLUMN_STYLES } from "../column-styles";
import type { Project, ProjectStatus } from "../types";
import { ProjectForm } from "./project-form";

const STAGGER_MS = 60;

function GripIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="currentColor">
      {[6, 10, 14].flatMap((y) =>
        [7, 13].map((x) => <circle key={`${String(x)}-${String(y)}`} cx={x} cy={y} r="1.4" />),
      )}
    </svg>
  );
}

interface CardBodyProps {
  project: Project;
  /** Drag handle wiring from dnd-kit; both absent in the floating drag preview. */
  setDragHandle?: (element: HTMLElement | null) => void;
  dragHandleProps?: Record<string, unknown>;
  onMoveNext?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** What a card looks like, shared by the board and the floating copy under the pointer. */
export function ProjectCardBody({
  project,
  setDragHandle,
  dragHandleProps,
  onMoveNext,
  onEdit,
  onDelete,
}: CardBodyProps) {
  const next: ProjectStatus = nextStatus(project.status);
  return (
    <div
      {...tiltTowardsPointer(CARD_TILT_DEGREES)}
      className={`tilt-3d relative flex gap-1 overflow-hidden rounded-2xl bg-surface py-3 pr-3 pl-4 shadow-sm ring-1 ring-ink/5 ${CARD_LIFT_CLASSES}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${COLUMN_STYLES[project.status].strip}`}
      />
      <div className="min-w-0 flex-1">
        <h3
          className={`font-semibold break-words ${project.status === "DONE" ? "text-ink/75 line-through" : ""}`}
        >
          {project.title}
        </h3>
        {project.description ? (
          <p className="mt-1 line-clamp-3 text-sm break-words text-ink/75">{project.description}</p>
        ) : null}
        {onMoveNext && onEdit && onDelete ? (
          <div className="-ml-3 mt-1 flex flex-wrap">
            <button
              type="button"
              className={TEXT_BUTTON_CLASSES}
              onClick={onMoveNext}
              aria-label={`Move ${project.title} to ${COLUMN_LABELS[next]}`}
            >
              {next === "PENDING" ? "↺" : "→"} {COLUMN_LABELS[next]}
            </button>
            <button
              type="button"
              className={TEXT_BUTTON_CLASSES}
              onClick={onEdit}
              aria-label={`Edit ${project.title}`}
            >
              Edit
            </button>
            <button
              type="button"
              className={TEXT_BUTTON_CLASSES}
              onClick={onDelete}
              aria-label={`Delete ${project.title}`}
            >
              Delete
            </button>
          </div>
        ) : null}
      </div>
      {setDragHandle ? (
        <button
          type="button"
          ref={setDragHandle}
          {...dragHandleProps}
          aria-label={`Drag ${project.title}`}
          className="flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-ink/50 hover:bg-ink/5 hover:text-ink active:cursor-grabbing focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <GripIcon />
        </button>
      ) : (
        // The floating drag preview is decorative: no second, unwired copy of the handle.
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center text-ink/50"
        >
          <GripIcon />
        </span>
      )}
    </div>
  );
}

function ConfirmProjectDelete({ project, onCancel }: { project: Project; onCancel: () => void }) {
  const deleteProject = useDeleteProject();
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm">
      <DeleteConfirmation
        label={`Delete ${project.title}?`}
        isPending={deleteProject.isPending}
        errorMessage={
          deleteProject.isError
            ? getProblemMessage(deleteProject.error, "Could not delete. Please try again.")
            : undefined
        }
        onConfirm={() => {
          deleteProject.mutate({ params: { path: { projectId: project.id } } });
        }}
        onCancel={onCancel}
      >
        Delete “{project.title}”?
      </DeleteConfirmation>
    </div>
  );
}

interface ProjectCardProps {
  project: Project;
  index: number;
  onMove: (project: Project, status: ProjectStatus) => void;
}

type CardMode = "view" | "edit" | "confirmDelete";

/** A sortable card: drag it by its handle, or use its buttons to move on, edit or delete. */
export function ProjectCard({ project, index, onMove }: ProjectCardProps) {
  const [mode, setMode] = useState<CardMode>("view");
  const reducedMotion = usePrefersReducedMotion();
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: project.id,
    data: { status: project.status },
    disabled: mode !== "view",
    ...(reducedMotion ? { transition: null } : {}),
  });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    animationDelay: `${String(index * STAGGER_MS)}ms`,
  };
  const showView = () => {
    setMode("view");
  };

  return (
    <li ref={setNodeRef} style={style} className="motion-safe:animate-rise-in">
      {mode === "edit" ? (
        <div className="rounded-2xl bg-surface p-4 shadow-sm">
          <ProjectForm project={project} onClose={showView} />
        </div>
      ) : mode === "confirmDelete" ? (
        <ConfirmProjectDelete project={project} onCancel={showView} />
      ) : (
        // While dragging, the card stays as a dashed placeholder where it will land.
        <div
          className={isDragging ? "rounded-2xl opacity-40 ring-2 ring-accent/50 ring-dashed" : ""}
        >
          <ProjectCardBody
            project={project}
            setDragHandle={setActivatorNodeRef}
            dragHandleProps={{ ...attributes, ...listeners }}
            onMoveNext={() => {
              onMove(project, nextStatus(project.status));
            }}
            onEdit={() => {
              setMode("edit");
            }}
            onDelete={() => {
              setMode("confirmDelete");
            }}
          />
        </div>
      )}
    </li>
  );
}
