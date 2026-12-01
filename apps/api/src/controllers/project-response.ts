import type { Schemas } from "../http/contract-types.js";
import type { ProjectRecord } from "../repositories/project.repository.js";

export function toProjectResponse(project: ProjectRecord): Schemas["Project"] {
  return {
    id: project.id,
    title: project.title,
    description: project.description,
    status: project.status,
    position: project.position,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}
