"use client";

import {
  type Announcements,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState } from "react";
import { useMediaQuery } from "@/lib/use-media-query";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { useCollapsedColumns } from "../collapsed-columns";
import {
  type BoardColumns,
  COLUMN_LABELS,
  findColumn,
  moveCard,
  PROJECT_STATUSES,
  statusOfHeaderDropId,
  toBoardColumns,
} from "../board";
import type { Project, ProjectStatus } from "../types";
import { ProjectCardBody } from "./project-card";
import { ProjectColumn } from "./project-column";
import { useBoardCollisionDetection } from "./use-board-collision-detection";

/** A small move before a drag starts, so taps on the handle stay taps. */
const POINTER_DRAG_DISTANCE_PX = 6;
/** Touch drags start after a short press, so swiping still scrolls the board. */
const TOUCH_PRESS_DELAY_MS = 180;
const TOUCH_TOLERANCE_PX = 6;
/** Tailwind's `sm` breakpoint: from here the columns sit side by side and never collapse. */
const SIDE_BY_SIDE_QUERY = "(min-width: 640px)";

interface ProjectBoardProps {
  projects: Project[];
  onMove: (projectId: string, status: ProjectStatus, position: number) => void;
}

function isColumnId(id: UniqueIdentifier): id is ProjectStatus {
  return PROJECT_STATUSES.some((status) => status === id);
}

/** The column an id refers to: a column itself, or the column holding that card. */
function columnOf(columns: BoardColumns, id: UniqueIdentifier): ProjectStatus | undefined {
  return isColumnId(id) ? id : findColumn(columns, String(id));
}

/** Where a drop on `overId` would place a card, for announcements: "Ongoing, position 2". */
function describeTarget(columns: BoardColumns, overId: UniqueIdentifier): string {
  const headerStatus = statusOfHeaderDropId(String(overId));
  if (headerStatus) return `the end of ${COLUMN_LABELS[headerStatus]}`;
  const status = columnOf(columns, overId);
  if (!status) return "no column";
  const column = columns[status];
  const index = isColumnId(overId) ? column.length : column.indexOf(String(overId));
  return `${COLUMN_LABELS[status]}, position ${String(index + 1)}`;
}

/**
 * Drag-and-drop across the three columns with mouse, touch or keyboard (Space to pick up, arrows
 * to move, Space to drop, Escape to cancel), announced for screen readers. The board keeps its own
 * column order while dragging and takes the server's order again once the drag is over.
 */
export function ProjectBoard({ projects, onMove }: ProjectBoardProps) {
  const reducedMotion = usePrefersReducedMotion();
  // Phones stack the columns and let each collapse; the server render assumes a phone.
  const isSideBySide = useMediaQuery(SIDE_BY_SIDE_QUERY);
  const collapsed = useCollapsedColumns();
  const serverColumns = toBoardColumns(projects);
  const [columns, setColumns] = useState(serverColumns);
  const [syncedProjects, setSyncedProjects] = useState(projects);
  const [activeId, setActiveId] = useState<string | null>(null);
  const byId = new Map(projects.map((project) => [project.id, project]));
  const { collisionDetection, markColumnChange } = useBoardCollisionDetection(columns);

  // Adopt the server's order whenever it changes, except mid-drag.
  if (projects !== syncedProjects && activeId === null) {
    setSyncedProjects(projects);
    setColumns(serverColumns);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: POINTER_DRAG_DISTANCE_PX } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: TOUCH_PRESS_DELAY_MS, tolerance: TOUCH_TOLERANCE_PX },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const titleOf = (id: UniqueIdentifier) => byId.get(String(id))?.title ?? "Project";
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${titleOf(active.id)} in ${describeTarget(columns, active.id)}.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} is over ${describeTarget(columns, over.id)}.`
        : `${titleOf(active.id)} is not over a column.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `Moved ${titleOf(active.id)} to ${describeTarget(columns, over.id)}.`
        : `${titleOf(active.id)} was dropped outside the board.`,
    onDragCancel: ({ active }) => `Cancelled. ${titleOf(active.id)} went back to where it was.`,
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
  };

  // Crossing into another column moves the card there right away, so it can be placed among them.
  // Drag-over events can arrive faster than renders, so this works on the latest state and returns
  // it unchanged when the card is already in that column (an unchanged state stops the re-render).
  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || over.id === active.id) return;
    const from = columnOf(columns, active.id);
    const to = columnOf(columns, over.id);
    if (!from || !to || from === to) return;
    markColumnChange();
    setColumns((current) => {
      const from = columnOf(current, active.id);
      const to = columnOf(current, over.id);
      if (!from || !to || from === to) return current;
      const overIndex = isColumnId(over.id)
        ? current[to].length
        : current[to].indexOf(String(over.id));
      return moveCard(current, String(active.id), to, overIndex);
    });
  };

  /** Where the card ends up: the end of a column whose header it was dropped on, or among cards. */
  const columnsAfterDrop = (
    projectId: string,
    overId: UniqueIdentifier | undefined,
  ): BoardColumns => {
    if (overId === undefined) return columns;
    const headerStatus = statusOfHeaderDropId(String(overId));
    if (headerStatus)
      return moveCard(columns, projectId, headerStatus, columns[headerStatus].length);
    const to = columnOf(columns, overId);
    if (to && !isColumnId(overId) && findColumn(columns, projectId) === to) {
      return moveCard(columns, projectId, to, columns[to].indexOf(String(overId)));
    }
    return columns;
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const projectId = String(active.id);
    const original = byId.get(projectId);
    const finalColumns = columnsAfterDrop(projectId, over?.id);
    setColumns(finalColumns);
    setActiveId(null);
    const status = findColumn(finalColumns, projectId);
    if (!original || !status) return;
    const position = finalColumns[status].indexOf(projectId);
    if (status !== original.status || position !== original.position)
      onMove(projectId, status, position);
  };

  const activeProject = activeId ? byId.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "To move a project, press Space to pick it up, use the arrow keys to move it, then press Space again to drop it, or Escape to cancel.",
        },
      }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setColumns(serverColumns);
      }}
    >
      {/* Stacked on phones (scroll the page as usual); side by side from the sm breakpoint. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        {PROJECT_STATUSES.map((status) => (
          <ProjectColumn
            key={status}
            status={status}
            projects={columns[status].flatMap((id) => byId.get(id) ?? [])}
            isCollapsible={!isSideBySide}
            isCollapsed={collapsed.isCollapsed(status, columns[status].length)}
            onToggleCollapsed={() => {
              collapsed.setCollapsed(
                status,
                !collapsed.isCollapsed(status, columns[status].length),
              );
            }}
            onMove={(project, toStatus) => {
              // The quick button sends a card to the end of the next column.
              onMove(project.id, toStatus, columns[toStatus].length);
            }}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
        {activeProject ? (
          // dnd-kit measures the overlay's first child, so it must stay untransformed: a scaled
          // box would sit above the card's real spot and make the first arrow key a no-op.
          <div className="cursor-grabbing">
            <div className="rotate-2 scale-105 rounded-2xl shadow-2xl shadow-ink/25">
              <ProjectCardBody project={activeProject} />
            </div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
