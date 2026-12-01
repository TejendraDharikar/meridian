import { randomUUID } from "node:crypto";
import type {
  NewProject,
  ProjectChanges,
  ProjectListQuery,
  ProjectPosition,
  ProjectRecord,
  ProjectRepository,
} from "../../../src/repositories/project.repository.js";
import {
  applyMove,
  type ColumnOrder,
  PROJECT_STATUSES,
  type ProjectStatus,
} from "../../../src/services/project-board.js";

interface StoredProject {
  userId: string;
  record: ProjectRecord;
}

function compareBoardOrder(a: ProjectPosition, b: ProjectPosition): number {
  const byStatus = PROJECT_STATUSES.indexOf(a.status) - PROJECT_STATUSES.indexOf(b.status);
  if (byStatus !== 0) return byStatus;
  if (a.position !== b.position) return a.position - b.position;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Same position rules as the Prisma repository, via the shared `applyMove`. */
export class InMemoryProjectRepository implements ProjectRepository {
  readonly projects = new Map<string, StoredProject>();

  list(userId: string, { status, after, take }: ProjectListQuery): Promise<ProjectRecord[]> {
    const rows = this.recordsFor(userId)
      .filter((project) => !status || project.status === status)
      .filter((project) => !after || compareBoardOrder(project, after) > 0)
      .sort(compareBoardOrder)
      .slice(0, take);
    return Promise.resolve(rows);
  }

  findById(userId: string, projectId: string): Promise<ProjectRecord | null> {
    const stored = this.projects.get(projectId);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  createAtEnd(userId: string, project: NewProject): Promise<ProjectRecord> {
    const now = new Date();
    const position = this.column(userId, project.status).length;
    const record = { id: randomUUID(), position, createdAt: now, updatedAt: now, ...project };
    this.projects.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  update(
    userId: string,
    projectId: string,
    changes: ProjectChanges,
  ): Promise<ProjectRecord | null> {
    const stored = this.projects.get(projectId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    const record = { ...stored.record, ...changes, updatedAt: new Date() };
    this.projects.set(projectId, { userId, record });
    return Promise.resolve(record);
  }

  delete(userId: string, projectId: string): Promise<boolean> {
    const stored = this.projects.get(projectId);
    if (stored?.userId !== userId) return Promise.resolve(false);
    this.projects.delete(projectId);
    this.writeColumns(userId, {
      [stored.record.status]: this.column(userId, stored.record.status),
    });
    return Promise.resolve(true);
  }

  move(
    userId: string,
    projectId: string,
    status: ProjectStatus,
    position: number,
  ): Promise<ProjectRecord | null> {
    const stored = this.projects.get(projectId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    const from = stored.record.status;
    const before: ColumnOrder = {
      [from]: this.column(userId, from),
      [status]: this.column(userId, status),
    };
    this.writeColumns(userId, applyMove(before, projectId, from, status, position));
    return this.findById(userId, projectId);
  }

  private column(userId: string, status: ProjectStatus): string[] {
    return this.recordsFor(userId)
      .filter((project) => project.status === status)
      .sort(compareBoardOrder)
      .map((project) => project.id);
  }

  private writeColumns(userId: string, columns: ColumnOrder): void {
    for (const status of PROJECT_STATUSES) {
      (columns[status] ?? []).forEach((id, position) => {
        const stored = this.projects.get(id);
        if (stored)
          this.projects.set(id, { userId, record: { ...stored.record, status, position } });
      });
    }
  }

  private recordsFor(userId: string): ProjectRecord[] {
    return [...this.projects.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }
}
