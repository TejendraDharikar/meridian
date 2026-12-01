import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { decodeCursor, invalidCursorError, type Page, toPage } from "../lib/cursor.js";
import type {
  ProjectChanges,
  ProjectPosition,
  ProjectRecord,
  ProjectRepository,
} from "../repositories/project.repository.js";
import { PROJECT_STATUSES, type ProjectStatus } from "./project-board.js";
import { requireNonBlank } from "./text-rules.js";

const CURSOR_KEY_COUNT = 3;
const TITLE_PATH = "/body/title";
const TITLE_LABEL = "Title";
const DEFAULT_STATUS: ProjectStatus = "PENDING";
const DECIMAL_INTEGER = /^\d+$/;

export interface ProjectListInput {
  status?: ProjectStatus | undefined;
  cursor?: string | undefined;
  limit: number;
}

export interface CreateProjectInput {
  title: string;
  description?: string | undefined;
  status?: ProjectStatus | undefined;
}

export interface UpdateProjectInput {
  title?: string | undefined;
  /** Null removes the description; undefined leaves it unchanged. */
  description?: string | null | undefined;
}

function isProjectStatus(value: string): value is ProjectStatus {
  return PROJECT_STATUSES.some((status) => status === value);
}

function decodeProjectCursor(cursor: string | undefined): ProjectPosition | undefined {
  if (cursor === undefined) return undefined;
  const [status = "", position = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  if (!isProjectStatus(status) || !DECIMAL_INTEGER.test(position)) throw invalidCursorError();
  return { status, position: Number(position), id };
}

/** A blank description is no description. */
function normalizeDescription(description: string | null | undefined): string | null {
  const trimmed = description?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function projectNotFound(): NotFoundError {
  return new NotFoundError("Project not found");
}

export class ProjectService {
  constructor(private readonly projects: ProjectRepository) {}

  /** One page of the board: Pending, then Ongoing, then Done, each in position order. */
  async list(userId: string, input: ProjectListInput): Promise<Page<ProjectRecord>> {
    const rows = await this.projects.list(userId, {
      status: input.status,
      after: decodeProjectCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (project) => [
      project.status,
      String(project.position),
      project.id,
    ]);
  }

  /** Adds a project at the end of a column (Pending unless another is given). */
  async create(userId: string, input: CreateProjectInput): Promise<ProjectRecord> {
    return this.projects.createAtEnd(userId, {
      title: requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL),
      description: normalizeDescription(input.description),
      status: input.status ?? DEFAULT_STATUS,
    });
  }

  async update(
    userId: string,
    projectId: string,
    input: UpdateProjectInput,
  ): Promise<ProjectRecord> {
    const changes: ProjectChanges = {};
    if (input.title !== undefined) {
      changes.title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    }
    if (input.description !== undefined) {
      changes.description = normalizeDescription(input.description);
    }
    const updated = await this.projects.update(userId, projectId, changes);
    if (!updated) throw projectNotFound();
    return updated;
  }

  async delete(userId: string, projectId: string): Promise<void> {
    if (!(await this.projects.delete(userId, projectId))) throw projectNotFound();
  }

  /** Moves a project to a column and index; an index past the end places it last. */
  async move(
    userId: string,
    projectId: string,
    status: ProjectStatus,
    position: number,
  ): Promise<ProjectRecord> {
    if (!Number.isSafeInteger(position) || position < 0) {
      throw new ValidationError("Invalid position", [
        { path: "/body/position", message: "must be a whole number from 0" },
      ]);
    }
    const moved = await this.projects.move(userId, projectId, status, position);
    if (!moved) throw projectNotFound();
    return moved;
  }
}
