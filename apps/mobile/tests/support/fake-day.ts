import type { components } from "@meridian/contract";
import { USER } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";

type Activity = components["schemas"]["Activity"];

const ACTIVITY_PATH = /^\/v1\/activities\/([^/]+)$/;

/** The changes a PATCH asks for; only the tick so far. */
function readChanges(body: string): Partial<Activity> {
  const changes: unknown = JSON.parse(body);
  if (typeof changes !== "object" || changes === null) return {};
  return "isDone" in changes && typeof changes.isDone === "boolean"
    ? { isDone: changes.isDone }
    : {};
}

/**
 * A server holding one day's activities that remembers changes, so the list loaded after a save
 * shows what was saved. `override` answers a request first; return undefined to let the day answer.
 */
export function createFakeDay(
  activities: Activity[],
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
) {
  const saved = new Map(activities.map((activity) => [activity.id, activity]));

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const overridden = override(request);
    if (overridden) return overridden;
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/activities" && request.method === "GET") {
      return json({ items: [...saved.values()], nextCursor: null });
    }
    const id = ACTIVITY_PATH.exec(request.path)?.[1];
    const activity = id === undefined ? undefined : saved.get(id);
    if (activity && request.method === "PATCH") {
      const updated = { ...activity, ...readChanges(request.body) };
      saved.set(activity.id, updated);
      return json(updated);
    }
    throw new Error(`Unexpected ${request.method} ${request.path}`);
  };

  return { answer, saved };
}
