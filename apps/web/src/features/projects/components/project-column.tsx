"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { COLUMN_LABELS, headerDropId } from "../board";
import { COLUMN_STYLES } from "../column-styles";
import type { Project, ProjectStatus } from "../types";
import { ProjectCard } from "./project-card";

interface ProjectColumnProps {
  status: ProjectStatus;
  projects: Project[];
  /** Phones only: the header toggles the column; desktop always shows every column. */
  isCollapsible: boolean;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onMove: (project: Project, status: ProjectStatus) => void;
}

function Chevron({ isOpen }: Readonly<{ isOpen: boolean }>) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className={`size-5 text-ink/60 transition-transform duration-200 motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`}
    >
      <path
        d="M7.5 5l5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The column name (which also names the whole section) and its card count. */
function ColumnTitle({ status, count }: Readonly<{ status: ProjectStatus; count: number }>) {
  return (
    <>
      <span
        id={`column-${status}`}
        className="flex items-center gap-2 font-display text-lg font-bold"
      >
        <span aria-hidden="true" className={`size-2.5 rounded-full ${COLUMN_STYLES[status].dot}`} />
        {COLUMN_LABELS[status]}
      </span>
      <span
        className="rounded-full bg-surface px-2.5 py-0.5 text-sm font-semibold shadow-sm"
        aria-label={`${String(count)} projects`}
      >
        {count}
      </span>
    </>
  );
}

/**
 * One board column: a header with its count and the sortable cards. The header
 * is also a drop target: dropping a card on it sends the card to the end of this column, which
 * makes moves short on phones, where columns are stacked and may be collapsed.
 */
export function ProjectColumn({
  status,
  projects,
  isCollapsible,
  isCollapsed,
  onToggleCollapsed,
  onMove,
}: ProjectColumnProps) {
  // The card list is a drop target too, so cards can land in an empty column.
  const { setNodeRef: setListRef, isOver: isOverList } = useDroppable({
    id: status,
    data: { status },
  });
  const { setNodeRef: setHeaderRef, isOver: isOverHeader } = useDroppable({
    id: headerDropId(status),
    data: { status },
  });
  const headingId = `column-${status}`;
  const bodyId = `column-body-${status}`;
  const showBody = !isCollapsible || !isCollapsed;
  const isTargeted = isOverList || isOverHeader;

  return (
    <section
      id={`board-${status}`}
      aria-labelledby={headingId}
      className={`flex flex-col gap-3 rounded-3xl p-3 transition-shadow duration-200 sm:min-w-0 sm:basis-0 sm:grow ${COLUMN_STYLES[status].wash} ${
        isTargeted ? "shadow-inner ring-2 ring-accent/40" : "ring-1 ring-ink/5"
      }`}
    >
      <h2 ref={setHeaderRef} className="rounded-2xl">
        {isCollapsible ? (
          <button
            type="button"
            aria-expanded={showBody}
            aria-controls={bodyId}
            onClick={onToggleCollapsed}
            className={`flex min-h-11 w-full items-center gap-2 rounded-2xl px-1 text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              isOverHeader ? "bg-accent/10" : ""
            }`}
          >
            <Chevron isOpen={showBody} />
            <span className="flex flex-1 items-center justify-between">
              <ColumnTitle status={status} count={projects.length} />
            </span>
          </button>
        ) : (
          <span className="flex items-center justify-between px-1">
            <ColumnTitle status={status} count={projects.length} />
          </span>
        )}
      </h2>
      {showBody ? (
        <div id={bodyId} className="flex flex-col gap-3 motion-safe:animate-rise-in sm:flex-1">
          <SortableContext
            items={projects.map((project) => project.id)}
            strategy={verticalListSortingStrategy}
          >
            <ul ref={setListRef} className="flex min-h-16 flex-col gap-2.5 sm:min-h-24 sm:flex-1">
              {projects.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} onMove={onMove} />
              ))}
              {projects.length === 0 ? (
                <li className="flex min-h-16 items-center justify-center rounded-2xl border-2 border-dashed border-ink/15 text-sm text-ink/75 sm:min-h-24">
                  Drop projects here
                </li>
              ) : null}
            </ul>
          </SortableContext>
        </div>
      ) : null}
    </section>
  );
}
