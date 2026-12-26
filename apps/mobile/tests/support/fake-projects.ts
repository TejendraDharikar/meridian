import { applyColumns, moveCard, toBoardColumns } from "@/features/projects/board";
import type { Project, ProjectStatus } from "@/features/projects/types";
import { problem } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";
import { makeProject } from "./project-fixtures";

const PROJECT_PATH = /^\/v1\/projects\/([^/]+)(\/move)?$/;
const NO_CONTENT = 204;

/**
 * A server holding projects that remembers changes and moves. `override` answers a request first;
 * return undefined to let the server answer.
 */
export function createFakeProjects(
  initial: Project[],
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  let projects = initial;

  const answerProjects = (request: SentRequest): Response => {
    if (request.path === "/v1/projects") {
      if (request.method === "GET") return json({ items: projects, nextCursor: null });
      const fields = JSON.parse(request.body) as Partial<Project>;
      const position = projects.filter(({ status }) => status === fields.status).length;
      const project = makeProject({ position, ...fields });
      projects = [...projects, project];
      return json(project, 201);
    }
    const [, projectId, move] = PROJECT_PATH.exec(request.path) ?? [];
    const project = projects.find(({ id }) => id === projectId);
    if (!project) return problem(404, "Not Found", "No such project.");
    if (request.method === "DELETE") {
      projects = projects.filter(({ id }) => id !== project.id);
      return new Response(null, { status: NO_CONTENT });
    }
    if (move) {
      const to = JSON.parse(request.body) as { status: ProjectStatus; position: number };
      const columns = moveCard(toBoardColumns(projects), project.id, to.status, to.position);
      projects = applyColumns(projects, columns);
      return json({ ...project, ...to });
    }
    const changed = { ...project, ...(JSON.parse(request.body) as Partial<Project>) };
    projects = projects.map((other) => (other.id === project.id ? changed : other));
    return json(changed);
  };

  const answer = (request: SentRequest): Response => override(request) ?? answerProjects(request);

  /** Titles in one section, in order. */
  const titles = (status: ProjectStatus) =>
    projects
      .filter((project) => project.status === status)
      .sort((a, b) => a.position - b.position)
      .map(({ title }) => title);
  return { answer, titles };
}
