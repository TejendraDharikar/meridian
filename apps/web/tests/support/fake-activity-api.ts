import { http, HttpResponse } from "msw";
import type { Activity, Routine } from "@/features/activities/types";
import type { Category } from "@/features/categories/types";
import { apiUrl } from "./api-url";
import { TEST_USER } from "./fixtures";
import { makeActivity, summaryOf } from "./activity-fixtures";
import { server } from "./msw-server";

interface FakeActivityApiOptions {
  activities?: Activity[];
  categories?: Category[];
  routines?: Routine[];
}

const SUNDAY_FROM_GET_DAY = 0;
const ISO_SUNDAY = 7;

function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === SUNDAY_FROM_GET_DAY ? ISO_SUNDAY : day;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * MSW handlers that behave like the activity and category endpoints over an in-memory list, so
 * screen tests can add, tick and delete and see the refetched result. Tests override single
 * handlers with `server.use(...)` to simulate failures.
 */
export function useFakeActivityApi({
  activities = [],
  categories = [],
  routines = [],
}: FakeActivityApiOptions) {
  const state = {
    activities: [...activities],
    categories: [...categories],
    routines: [...routines],
    /** (routine, day) pairs applied, like the API's RoutineOccurrence table. */
    occurrences: new Set<string>(),
  };
  const updateRoutine = (id: unknown, changes: Partial<Routine>) => {
    const index = state.routines.findIndex((routine) => routine.id === id);
    const existing = state.routines[index];
    if (!existing) return null;
    const updated = { ...existing, ...changes };
    state.routines[index] = updated;
    return updated;
  };
  const requests: { method: string; path: string; body: unknown }[] = [];

  const record = async (request: Request) => {
    // Pause and resume are POSTs without a body.
    const text = await request.text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body });
    return body;
  };
  const dayOf = (request: Request) => new URL(request.url).searchParams.get("date") ?? "";

  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)),
    http.get(apiUrl("/v1/categories"), () =>
      HttpResponse.json({ items: state.categories, nextCursor: null }),
    ),
    http.get(apiUrl("/v1/activities"), ({ request }) =>
      HttpResponse.json({
        items: state.activities.filter((activity) => activity.date === dayOf(request)),
        nextCursor: null,
      }),
    ),
    http.get(apiUrl("/v1/activities/summary"), ({ request }) => {
      const date = dayOf(request);
      return HttpResponse.json(
        summaryOf(
          date,
          state.activities.filter((activity) => activity.date === date),
        ),
      );
    }),
    http.post(apiUrl("/v1/activities"), async ({ request }) => {
      const body = await record(request);
      // Like the API, an activity added without minutes has none.
      const created = makeActivity({
        minutes: 0,
        ...(typeof body === "object" && body !== null ? body : {}),
      });
      state.activities.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    // Today's "Needs you today" card reads these; empty means it stays hidden.
    http.get(apiUrl("/v1/metrics"), () => HttpResponse.json({ items: [], nextCursor: null })),
    http.get(apiUrl("/v1/plans"), () => HttpResponse.json({ items: [], nextCursor: null })),
    http.get(apiUrl("/v1/recurring-transactions"), () => HttpResponse.json({ items: [] })),
    http.get(apiUrl("/v1/budgets"), ({ request }) =>
      HttpResponse.json({ month: new URL(request.url).searchParams.get("month"), items: [] }),
    ),
    http.get(apiUrl("/v1/routines"), () => HttpResponse.json({ items: state.routines })),
    http.post(apiUrl("/v1/routines"), async ({ request }) => {
      const body = await record(request);
      const fields = isObject(body) ? body : {};
      const created: Routine = {
        id: `0194f0c2-0000-7000-8000-0000000008${String(state.routines.length).padStart(2, "0")}`,
        title: typeof fields.title === "string" ? fields.title : "",
        categoryId: typeof fields.categoryId === "string" ? fields.categoryId : null,
        minutes: typeof fields.minutes === "number" ? fields.minutes : 0,
        weekdays: Array.isArray(fields.weekdays) ? fields.weekdays.map(Number) : [],
        isPaused: false,
        createdAt: "2026-11-28T00:00:00.000Z",
        updatedAt: "2026-11-28T00:00:00.000Z",
      };
      state.routines.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    // Not recorded: Today calls it on every open, which would crowd the recorded requests.
    http.post(apiUrl("/v1/routines/apply"), async ({ request }) => {
      const body: unknown = await request.json();
      const date = isObject(body) && typeof body.date === "string" ? body.date : "";
      let added = 0;
      for (const routine of state.routines) {
        const key = `${routine.id}:${date}`;
        if (routine.isPaused || !routine.weekdays.includes(isoWeekday(date))) continue;
        if (state.occurrences.has(key)) continue;
        state.occurrences.add(key);
        state.activities.push(
          makeActivity({
            date,
            title: routine.title,
            categoryId: routine.categoryId,
            minutes: routine.minutes,
            routineId: routine.id,
          }),
        );
        added++;
      }
      return HttpResponse.json({ added });
    }),
    http.patch(apiUrl("/v1/routines/:routineId"), async ({ request, params }) => {
      const body = await record(request);
      const updated = updateRoutine(params.routineId, isObject(body) ? body : {});
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.delete(apiUrl("/v1/routines/:routineId"), async ({ request, params }) => {
      await record(request);
      state.routines = state.routines.filter((routine) => routine.id !== params.routineId);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl("/v1/routines/:routineId/pause"), async ({ request, params }) => {
      await record(request);
      const updated = updateRoutine(params.routineId, { isPaused: true });
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.post(apiUrl("/v1/routines/:routineId/resume"), async ({ request, params }) => {
      await record(request);
      const updated = updateRoutine(params.routineId, { isPaused: false });
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.post(apiUrl("/v1/activities/move-unfinished"), async ({ request }) => {
      const body = await record(request);
      const isMove =
        typeof body === "object" && body !== null && "fromDate" in body && "toDate" in body;
      if (!isMove) return new HttpResponse(null, { status: 400 });
      let moved = 0;
      state.activities = state.activities.map((activity) => {
        if (activity.date !== body.fromDate || activity.isDone) return activity;
        moved++;
        return { ...activity, date: String(body.toDate) };
      });
      return HttpResponse.json({ moved });
    }),
    http.patch(apiUrl("/v1/activities/:activityId"), async ({ request, params }) => {
      const body = await record(request);
      const index = state.activities.findIndex((activity) => activity.id === params.activityId);
      const existing = state.activities[index];
      if (!existing || typeof body !== "object" || body === null) {
        return new HttpResponse(null, { status: 404 });
      }
      const updated = { ...existing, ...body };
      state.activities[index] = updated;
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/activities/:activityId"), async ({ request, params }) => {
      await record(request);
      state.activities = state.activities.filter((activity) => activity.id !== params.activityId);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl("/v1/categories"), async ({ request }) => {
      const body = await record(request);
      const name =
        typeof body === "object" && body !== null && "name" in body ? String(body.name) : "";
      const created: Category = {
        id: `0194f0c2-0000-7000-8000-${String(900 + state.categories.length).padStart(12, "0")}`,
        kind: "ACTIVITY",
        name,
        color: "#8D99AE",
        createdAt: "2026-11-28T00:00:00.000Z",
        updatedAt: "2026-11-28T00:00:00.000Z",
      };
      state.categories.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
  );

  return { state, requests };
}
