import type { components } from "@meridian/contract";
import type { Routine } from "@/features/today/use-routines";
import { problem } from "./api-data";
import { json, readFields, type SentRequest } from "./fake-fetch";

const ROUTINES_PATH = "/v1/routines";
const ROUTINE_PATH = /^\/v1\/routines\/([^/]+)(?:\/(pause|resume))?$/;

let nextRoutine = 1;

export function makeRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: `0199d5b2-6c7a-7f00-d000-${String(nextRoutine++).padStart(12, "0")}`,
    title: "Morning run",
    categoryId: null,
    minutes: 30,
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    isPaused: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * Routines that remember changes. `addToDay` puts one on a day unless it is already there, and says
 * whether it did. For simplicity an active routine is due every day.
 */
export function createFakeRoutines(
  initial: readonly Routine[],
  addToDay: (routine: Routine, date: string) => boolean,
) {
  const saved = new Map(initial.map((routine) => [routine.id, routine]));

  const save = (routine: Routine, status = 200): Response => {
    saved.set(routine.id, routine);
    return json(routine, status);
  };

  /** Undefined for a request that is not about routines. */
  const answer = ({ method, path, body }: SentRequest): Response | undefined => {
    if (path === `${ROUTINES_PATH}/apply`) {
      const date = String(readFields(body).date);
      const active = [...saved.values()].filter(({ isPaused }) => !isPaused);
      return json({ added: active.filter((routine) => addToDay(routine, date)).length });
    }
    if (path === ROUTINES_PATH) {
      if (method === "GET") return json({ items: [...saved.values()] });
      return save(
        makeRoutine(JSON.parse(body) as components["schemas"]["CreateRoutineRequest"]),
        201,
      );
    }
    const [, id, action] = ROUTINE_PATH.exec(path) ?? [];
    if (id === undefined) return undefined;
    const routine = saved.get(id);
    if (!routine) return problem(404, "Not Found", "No such routine.");
    if (action) return save({ ...routine, isPaused: action === "pause" });
    if (method === "DELETE") {
      saved.delete(id);
      return new Response(null, { status: 204 });
    }
    return save({ ...routine, ...readFields(body) });
  };

  return { answer, saved };
}
