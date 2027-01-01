import type { components } from "@meridian/contract";
import { makeActivity, makeCategory, problem, USER } from "./api-data";
import type { Routine } from "@/features/today/use-routines";
import { json, readFields, type SentRequest } from "./fake-fetch";
import { createFakeRoutines } from "./fake-routines";

type Activity = components["schemas"]["Activity"];

/** The day's categories: one that fits an activity, and one that does not. */
export const HEALTH = makeCategory({ name: "Health", kind: "ACTIVITY" });
const FOOD = makeCategory({ name: "Food", kind: "EXPENSE" });

/** What the "Needs you today" card reads, with nothing in it. */
const EMPTY_LISTS = new Set([
  "/v1/metrics",
  "/v1/plans",
  "/v1/recurring-transactions",
  "/v1/budgets",
]);

const ACTIVITY_PATH = /^\/v1\/activities\/([^/]+)$/;

let nextTimestamp = 0;

/** A create's fields, read without trusting the body's shape. */
function readCreate(body: string): Activity {
  const fields: unknown = JSON.parse(body);
  if (typeof fields !== "object" || fields === null) throw new Error("Create without a body");
  const text = (name: string) =>
    name in fields && typeof Reflect.get(fields, name) === "string"
      ? String(Reflect.get(fields, name))
      : "";
  const minutes = "minutes" in fields && typeof fields.minutes === "number" ? fields.minutes : 0;
  const createdAt = new Date(Date.UTC(2026, 11, 12, 2, 0, nextTimestamp++)).toISOString();
  return {
    id: text("id"),
    date: text("date"),
    title: text("title"),
    minutes,
    categoryId: text("categoryId") || null,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** The changes a PATCH asks for: the tick, the title, the minutes, the category and the day. */
function readChanges(body: string): Partial<Activity> {
  const changes: unknown = JSON.parse(body);
  if (typeof changes !== "object" || changes === null) return {};
  return {
    ...("isDone" in changes && typeof changes.isDone === "boolean"
      ? { isDone: changes.isDone }
      : {}),
    ...("title" in changes && typeof changes.title === "string" ? { title: changes.title } : {}),
    ...("minutes" in changes && typeof changes.minutes === "number"
      ? { minutes: changes.minutes }
      : {}),
    ...("date" in changes && typeof changes.date === "string" ? { date: changes.date } : {}),
    ...("categoryId" in changes
      ? { categoryId: typeof changes.categoryId === "string" ? changes.categoryId : null }
      : {}),
  };
}

/**
 * A server holding activities that remembers changes, so the list loaded after a save shows what
 * was saved. `override` answers a request first; return undefined to let the server answer.
 */
export function createFakeDay(
  activities: Activity[],
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
  initialRoutines: readonly Routine[] = [],
) {
  const saved = new Map(activities.map((activity) => [activity.id, activity]));

  const routines = createFakeRoutines(
    initialRoutines,
    ({ id: routineId, title, minutes }, date) => {
      if ([...saved.values()].some((activity) => activity.routineId === routineId)) return false;
      const activity = makeActivity({ date, title, minutes, routineId });
      saved.set(activity.id, activity);
      return true;
    },
  );

  const listDay = (day: string | null) => [...saved.values()].filter(({ date }) => date === day);

  const moveUnfinished = (body: string): Response => {
    const { fromDate, toDate } = readFields(body);
    const unfinished = [...saved.values()].filter(
      ({ date, isDone }) => date === fromDate && !isDone,
    );
    for (const activity of unfinished) {
      saved.set(activity.id, { ...activity, date: String(toDate) });
    }
    return json({ moved: unfinished.length });
  };

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const answered = override(request) ?? routines.answer(request);
    if (answered) return answered;
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/categories") return json({ items: [HEALTH, FOOD], nextCursor: null });
    if (EMPTY_LISTS.has(request.path)) return json({ items: [], nextCursor: null });
    if (request.path === "/v1/activities" && request.method === "GET") {
      return json({ items: listDay(request.query.get("date")), nextCursor: null });
    }
    if (request.path === "/v1/activities/move-unfinished") return moveUnfinished(request.body);
    if (request.path === "/v1/activities" && request.method === "POST") {
      const created = readCreate(request.body);
      // A repeated ID gets the first save back, as the API does for retries.
      const earlier = saved.get(created.id);
      if (earlier) return json(earlier, 200);
      saved.set(created.id, created);
      return json(created, 201);
    }
    const id = ACTIVITY_PATH.exec(request.path)?.[1];
    const activity = id === undefined ? undefined : saved.get(id);
    if (id !== undefined && request.method === "DELETE") {
      return saved.delete(id)
        ? new Response(null, { status: 204 })
        : problem(404, "Not Found", "No such activity.");
    }
    if (activity && request.method === "PATCH") {
      const updated = { ...activity, ...readChanges(request.body) };
      saved.set(activity.id, updated);
      return json(updated);
    }
    throw new Error(`Unexpected ${request.method} ${request.path}`);
  };

  return { answer, saved, routines: routines.saved };
}
