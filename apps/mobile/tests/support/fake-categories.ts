import type { components } from "@meridian/contract";
import { makeCategory, problem } from "./api-data";
import { json, readFields, type SentRequest } from "./fake-fetch";

type Category = components["schemas"]["Category"];

const CATEGORY_PATH = /^\/v1\/categories\/([^/]+)$/;
const KINDS: readonly Category["kind"][] = ["EXPENSE", "INCOME", "ACTIVITY"];

/** Categories that remember changes, one name per kind. `override` answers a request first. */
export function createFakeCategories(
  initial: readonly Category[],
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
) {
  const saved = new Map(initial.map((category) => [category.id, category]));

  const save = (category: Category, status?: number): Response => {
    const hasTwin = [...saved.values()].some(
      ({ id, kind, name }) =>
        id !== category.id && kind === category.kind && name === category.name,
    );
    if (hasTwin) return problem(409, "Conflict", "Already there.");
    saved.set(category.id, category);
    return json(category, status);
  };

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const answered = override(request);
    if (answered) return answered;
    const { name, color, kind } = readFields(request.body);
    const changes = {
      ...(typeof name === "string" ? { name } : {}),
      ...(typeof color === "string" ? { color } : {}),
    };
    if (request.path === "/v1/categories") {
      if (request.method === "GET") return json({ items: [...saved.values()], nextCursor: null });
      const knownKind = KINDS.find((known) => known === kind);
      return save(makeCategory({ ...changes, ...(knownKind ? { kind: knownKind } : {}) }), 201);
    }
    const id = CATEGORY_PATH.exec(request.path)?.[1] ?? "";
    const category = saved.get(id);
    if (!category) return problem(404, "Not Found", "No such category.");
    if (request.method === "PATCH") return save({ ...category, ...changes });
    saved.delete(id);
    return new Response(null, { status: 204 });
  };

  return { answer, saved };
}
