import { http, HttpResponse } from "msw";
import type { Project, ProjectStatus } from "@/features/projects/types";
import { apiUrl } from "./api-url";
import { makeProject } from "./project-fixtures";
import { server } from "./msw-server";

const CURSOR_PATTERN = /^next-(\d+)$/;
const COLUMN_ORDER: readonly ProjectStatus[] = ["PENDING", "ONGOING", "DONE"];

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStatus(value: unknown): value is ProjectStatus {
  return COLUMN_ORDER.some((status) => status === value);
}

function boardOrder(a: Project, b: Project): number {
  return COLUMN_ORDER.indexOf(a.status) - COLUMN_ORDER.indexOf(b.status) || a.position - b.position;
}

/**
 * MSW handlers that behave like /v1/projects over an in-memory board, keeping positions gap-free
 * like the real API. Cursors look like `next-100`; any other cursor is refused.
 */
export function useFakeProjectApi({ projects = [] }: { projects?: Project[] }) {
  const state = { projects: [...projects] };
  const requests: RecordedRequest[] = [];
  const record = async (request: Request): Promise<unknown> => {
    const hasBody = request.method === "POST" || request.method === "PATCH";
    const body: unknown = hasBody ? await request.json() : undefined;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body });
    return body;
  };
  const column = (status: ProjectStatus) =>
    state.projects
      .filter((project) => project.status === status)
      .sort((a, b) => a.position - b.position);
  const renumber = (status: ProjectStatus, ids: string[]) => {
    state.projects = state.projects.map((project) => {
      const index = ids.indexOf(project.id);
      return index === -1 ? project : { ...project, status, position: index };
    });
  };

  server.use(
    http.get(apiUrl("/v1/projects"), ({ request }) => {
      const params = new URL(request.url).searchParams;
      const cursor = params.get("cursor");
      const match = cursor === null ? null : CURSOR_PATTERN.exec(cursor);
      if (cursor !== null && !match) {
        return HttpResponse.json(
          { type: "about:blank", title: "Bad Request", status: 400 },
          { status: 400 },
        );
      }
      const start = Number(match?.[1] ?? "0");
      const end = start + Number(params.get("limit") ?? "50");
      const sorted = [...state.projects].sort(boardOrder);
      return HttpResponse.json({
        items: sorted.slice(start, end),
        nextCursor: end < sorted.length ? `next-${String(end)}` : null,
      });
    }),
    http.post(apiUrl("/v1/projects"), async ({ request }) => {
      const body = await record(request);
      const status = isObject(body) && isStatus(body.status) ? body.status : "PENDING";
      const title = isObject(body) && typeof body.title === "string" ? body.title : "";
      const created = makeProject({ title, status, position: column(status).length });
      state.projects.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(apiUrl("/v1/projects/:projectId"), async ({ request, params }) => {
      const body = await record(request);
      const existing = state.projects.find((project) => project.id === params.projectId);
      if (!existing || !isObject(body)) return new HttpResponse(null, { status: 404 });
      const updated = { ...existing, ...body };
      state.projects = state.projects.map((project) =>
        project.id === existing.id ? updated : project,
      );
      return HttpResponse.json(updated);
    }),
    http.post(apiUrl("/v1/projects/:projectId/move"), async ({ request, params }) => {
      const body = await record(request);
      const existing = state.projects.find((project) => project.id === params.projectId);
      if (
        !existing ||
        !isObject(body) ||
        !isStatus(body.status) ||
        typeof body.position !== "number"
      ) {
        return new HttpResponse(null, { status: 404 });
      }
      const source = column(existing.status).filter((project) => project.id !== existing.id);
      renumber(
        existing.status,
        source.map((project) => project.id),
      );
      const target = column(body.status)
        .filter((project) => project.id !== existing.id)
        .map((project) => project.id);
      const index = Math.min(body.position, target.length);
      renumber(body.status, [...target.slice(0, index), existing.id, ...target.slice(index)]);
      return HttpResponse.json(state.projects.find((project) => project.id === existing.id));
    }),
    http.delete(apiUrl("/v1/projects/:projectId"), async ({ request, params }) => {
      await record(request);
      const existing = state.projects.find((project) => project.id === params.projectId);
      state.projects = state.projects.filter((project) => project.id !== params.projectId);
      if (existing)
        renumber(
          existing.status,
          column(existing.status).map((project) => project.id),
        );
      return new HttpResponse(null, { status: 204 });
    }),
  );

  return { state, requests };
}
