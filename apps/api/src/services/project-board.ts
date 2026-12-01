/** Columns of the project board, in display order. */
export const PROJECT_STATUSES = ["PENDING", "ONGOING", "DONE"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Project IDs per column, in position order (index = position). */
export type ColumnOrder = Partial<Record<ProjectStatus, readonly string[]>>;

/** A row whose column or position must change to match a new order. */
export interface PositionChange {
  id: string;
  status: ProjectStatus;
  position: number;
}

/** Clamps a requested index into `0..size` (size itself means "last"). */
export function clampPosition(position: number, size: number): number {
  return Math.min(Math.max(position, 0), size);
}

/**
 * The columns after moving `projectId` from `fromStatus` to `toStatus` at `toPosition`. The card
 * is taken out first, so the target index refers to the column without it; a position past the end
 * places it last. Every column stays gap-free.
 */
export function applyMove(
  columns: ColumnOrder,
  projectId: string,
  fromStatus: ProjectStatus,
  toStatus: ProjectStatus,
  toPosition: number,
): ColumnOrder {
  const source = (columns[fromStatus] ?? []).filter((id) => id !== projectId);
  const target = fromStatus === toStatus ? source : [...(columns[toStatus] ?? [])];
  const index = clampPosition(toPosition, target.length);
  const placed = [...target.slice(0, index), projectId, ...target.slice(index)];
  return fromStatus === toStatus
    ? { ...columns, [toStatus]: placed }
    : { ...columns, [fromStatus]: source, [toStatus]: placed };
}

/** The rows whose stored (status, position) differ from their place in `after`. */
export function positionChanges(before: ColumnOrder, after: ColumnOrder): PositionChange[] {
  const previous = new Map<string, { status: ProjectStatus; position: number }>();
  for (const status of PROJECT_STATUSES) {
    (before[status] ?? []).forEach((id, position) => previous.set(id, { status, position }));
  }
  const changes: PositionChange[] = [];
  for (const status of PROJECT_STATUSES) {
    (after[status] ?? []).forEach((id, position) => {
      const old = previous.get(id);
      if (old?.status !== status || old.position !== position) {
        changes.push({ id, status, position });
      }
    });
  }
  return changes;
}
