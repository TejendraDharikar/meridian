// Copied from apps/web/src/features/projects/board.ts, without the parts for dragging. Keep the two
// the same; share them on a third copy.

import type { Project, ProjectStatus } from "./types";

/** Board columns, left to right. */
export const PROJECT_STATUSES: readonly ProjectStatus[] = ["PENDING", "ONGOING", "DONE"];

export const COLUMN_LABELS: Record<ProjectStatus, string> = {
  PENDING: "Pending",
  ONGOING: "Ongoing",
  DONE: "Done",
};

/** Project IDs per column, in position order. */
export type BoardColumns = Record<ProjectStatus, string[]>;

/** Groups projects into columns, each sorted by position. */
export function toBoardColumns(projects: readonly Project[]): BoardColumns {
  const columns: BoardColumns = { PENDING: [], ONGOING: [], DONE: [] };
  for (const project of [...projects].sort((a, b) => a.position - b.position)) {
    columns[project.status].push(project.id);
  }
  return columns;
}

/**
 * Mirrors the API's move: take the card out, then insert it at `position` in `toStatus` (past the
 * end means last). Used for the optimistic cache update.
 */
export function moveCard(
  columns: BoardColumns,
  projectId: string,
  toStatus: ProjectStatus,
  position: number,
): BoardColumns {
  const without: BoardColumns = {
    PENDING: columns.PENDING.filter((id) => id !== projectId),
    ONGOING: columns.ONGOING.filter((id) => id !== projectId),
    DONE: columns.DONE.filter((id) => id !== projectId),
  };
  const target = without[toStatus];
  const index = Math.min(Math.max(position, 0), target.length);
  return { ...without, [toStatus]: [...target.slice(0, index), projectId, ...target.slice(index)] };
}

/** Projects with status and position rewritten to match `columns`. */
export function applyColumns(projects: readonly Project[], columns: BoardColumns): Project[] {
  const byId = new Map(projects.map((project) => [project.id, project]));
  return PROJECT_STATUSES.flatMap((status) =>
    columns[status].flatMap((id, position) => {
      const project = byId.get(id);
      return project ? [{ ...project, status, position }] : [];
    }),
  );
}
