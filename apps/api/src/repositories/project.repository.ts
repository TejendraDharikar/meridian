import type { PrismaClient } from "../db/prisma-client.js";
import { ROW_LOCKING_TRANSACTION } from "../db/transactions.js";
import type { Prisma } from "../generated/prisma/client.js";
import {
  applyMove,
  type ColumnOrder,
  PROJECT_STATUSES,
  type ProjectStatus,
  positionChanges,
} from "../services/project-board.js";

export interface ProjectRecord {
  id: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewProject {
  title: string;
  description: string | null;
  status: ProjectStatus;
}

export interface ProjectChanges {
  title?: string;
  description?: string | null;
}

/** Position in board order (column, then position, then id); the next page starts after it. */
export interface ProjectPosition {
  status: ProjectStatus;
  position: number;
  id: string;
}

export interface ProjectListQuery {
  status?: ProjectStatus | undefined;
  after?: ProjectPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

/**
 * Keeps each column's positions gap-free (0, 1, 2…). Every write that touches positions locks the
 * user's row first, so concurrent moves by the same user run one after another.
 */
export interface ProjectRepository {
  list(userId: string, query: ProjectListQuery): Promise<ProjectRecord[]>;
  findById(userId: string, projectId: string): Promise<ProjectRecord | null>;
  /** Adds the project at the end of its column. */
  createAtEnd(userId: string, project: NewProject): Promise<ProjectRecord>;
  /** Returns null when the project does not exist for this user. */
  update(userId: string, projectId: string, changes: ProjectChanges): Promise<ProjectRecord | null>;
  /** Closes the gap it leaves. Returns false when the project does not exist for this user. */
  delete(userId: string, projectId: string): Promise<boolean>;
  /** Moves to `position` in `status` (past the end means last). Null when the project is missing. */
  move(
    userId: string,
    projectId: string,
    status: ProjectStatus,
    position: number,
  ): Promise<ProjectRecord | null>;
}

const PROJECT_FIELDS = {
  id: true,
  title: true,
  description: true,
  status: true,
  position: true,
  createdAt: true,
  updatedAt: true,
} as const;

type Transaction = Prisma.TransactionClient;

/** Board order across columns: later columns, or the same column further down. */
function afterWhere(after: ProjectPosition | undefined) {
  if (!after) return {};
  const laterStatuses = PROJECT_STATUSES.slice(PROJECT_STATUSES.indexOf(after.status) + 1);
  return {
    OR: [
      { status: { in: laterStatuses } },
      { status: after.status, position: { gt: after.position } },
      { status: after.status, position: after.position, id: { gt: after.id } },
    ],
  };
}

/** Serialises position writes per user. The User row is a natural per-user mutex. */
async function lockUser(tx: Transaction, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

async function readColumns(
  tx: Transaction,
  userId: string,
  statuses: readonly ProjectStatus[],
): Promise<ColumnOrder> {
  const rows = await tx.project.findMany({
    where: { userId, status: { in: [...statuses] } },
    orderBy: [{ position: "asc" }, { id: "asc" }],
    select: { id: true, status: true },
  });
  const columns: ColumnOrder = {};
  for (const status of statuses) {
    columns[status] = rows.filter((row) => row.status === status).map((row) => row.id);
  }
  return columns;
}

async function writeOrder(tx: Transaction, before: ColumnOrder, after: ColumnOrder) {
  for (const change of positionChanges(before, after)) {
    await tx.project.update({
      where: { id: change.id },
      data: { status: change.status, position: change.position },
    });
  }
}

export class PrismaProjectRepository implements ProjectRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string, { status, after, take }: ProjectListQuery): Promise<ProjectRecord[]> {
    return this.prisma.project.findMany({
      where: { userId, ...(status ? { status } : {}), ...afterWhere(after) },
      // Postgres sorts an enum by its declared order: PENDING, ONGOING, DONE.
      orderBy: [{ status: "asc" }, { position: "asc" }, { id: "asc" }],
      take,
      select: PROJECT_FIELDS,
    });
  }

  findById(userId: string, projectId: string): Promise<ProjectRecord | null> {
    return this.prisma.project.findFirst({
      where: { id: projectId, userId },
      select: PROJECT_FIELDS,
    });
  }

  createAtEnd(userId: string, project: NewProject): Promise<ProjectRecord> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const position = await tx.project.count({ where: { userId, status: project.status } });
      return tx.project.create({
        data: { ...project, userId, position },
        select: PROJECT_FIELDS,
      });
    }, ROW_LOCKING_TRANSACTION);
  }

  async update(
    userId: string,
    projectId: string,
    changes: ProjectChanges,
  ): Promise<ProjectRecord | null> {
    const { count } = await this.prisma.project.updateMany({
      where: { id: projectId, userId },
      data: changes,
    });
    return count === 0 ? null : this.findById(userId, projectId);
  }

  delete(userId: string, projectId: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const project = await tx.project.findFirst({
        where: { id: projectId, userId },
        select: { status: true },
      });
      if (!project) return false;
      const before = await readColumns(tx, userId, [project.status]);
      await tx.project.delete({ where: { id: projectId } });
      const after = {
        [project.status]: (before[project.status] ?? []).filter((id) => id !== projectId),
      };
      await writeOrder(tx, before, after);
      return true;
    }, ROW_LOCKING_TRANSACTION);
  }

  move(
    userId: string,
    projectId: string,
    status: ProjectStatus,
    position: number,
  ): Promise<ProjectRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const project = await tx.project.findFirst({
        where: { id: projectId, userId },
        select: { status: true },
      });
      if (!project) return null;
      const before = await readColumns(tx, userId, [...new Set([project.status, status])]);
      const after = applyMove(before, projectId, project.status, status, position);
      await writeOrder(tx, before, after);
      return tx.project.findFirst({ where: { id: projectId, userId }, select: PROJECT_FIELDS });
    }, ROW_LOCKING_TRANSACTION);
  }
}
