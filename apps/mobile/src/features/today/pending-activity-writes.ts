import { z } from "zod";
import type { CalendarDate } from "@/lib/dates";
import { ACTIVITY_WRITE } from "./activity-writes";
import type { Activity } from "./use-today";

/**
 * Activity saves still waiting to reach the server (ADR 0028), and how Today looks once they land.
 * The screen lays them over the server's data instead of writing them into the cache, so a
 * refetch can never wipe one, and one the server refuses simply disappears. A trimmed copy of the
 * website's pending-activity-writes.ts.
 */

// Waiting saves are restored from the phone, so their variables are read, not trusted.
const newActivitySchema = z.object({
  id: z.string(),
  date: z.string(),
  title: z.string(),
  categoryId: z.string().optional(),
  minutes: z.number().optional(),
});

const activityChangesSchema = z.object({
  date: z.string().optional(),
  title: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  minutes: z.number().optional(),
  isDone: z.boolean().optional(),
});

const activityIdSchema = z.object({
  params: z.object({ path: z.object({ activityId: z.string() }) }),
});

type ActivityChanges = z.infer<typeof activityChangesSchema>;

export type PendingActivityWrite =
  | { kind: "create"; activity: z.infer<typeof newActivitySchema>; submittedAt: number }
  | { kind: "update"; activityId: string; changes: ActivityChanges; submittedAt: number }
  | { kind: "delete"; activityId: string };

/**
 * One waiting save as Today needs it, from its mutation's name and variables. Undefined for any
 * other save, or one whose variables are not in the expected shape.
 */
export function readPendingActivityWrite(
  name: unknown,
  variables: unknown,
  submittedAt: number,
): PendingActivityWrite | undefined {
  if (name === ACTIVITY_WRITE.create) {
    const parsed = z.object({ body: newActivitySchema }).safeParse(variables);
    return parsed.success ? { kind: "create", activity: parsed.data.body, submittedAt } : undefined;
  }
  if (name === ACTIVITY_WRITE.update) {
    const parsed = activityIdSchema.extend({ body: activityChangesSchema }).safeParse(variables);
    if (!parsed.success) return undefined;
    const { params, body } = parsed.data;
    return { kind: "update", activityId: params.path.activityId, changes: body, submittedAt };
  }
  if (name === ACTIVITY_WRITE.delete) {
    const parsed = activityIdSchema.safeParse(variables);
    return parsed.success
      ? { kind: "delete", activityId: parsed.data.params.path.activityId }
      : undefined;
  }
  return undefined;
}

function newActivity(activity: z.infer<typeof newActivitySchema>, submittedAt: number): Activity {
  const createdAt = new Date(submittedAt).toISOString();
  return {
    id: activity.id,
    date: activity.date,
    title: activity.title,
    categoryId: activity.categoryId ?? null,
    minutes: activity.minutes ?? 0,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** The server's rules for an edit: `doneAt` is set on the first tick and cleared on untick. */
function changedActivity(
  activity: Activity,
  changes: ActivityChanges,
  submittedAt: number,
): Activity {
  const at = new Date(submittedAt).toISOString();
  const isDone = changes.isDone ?? activity.isDone;
  return {
    ...activity,
    ...changes,
    categoryId: changes.categoryId === undefined ? activity.categoryId : changes.categoryId,
    isDone,
    doneAt: isDone ? (activity.doneAt ?? at) : null,
    updatedAt: at,
  };
}

/**
 * A day's activities as they will be once every waiting save lands, in the server's order.
 * `knownActivities` are ones saved on the phone for other days, so one moved here shows too.
 */
export function withPendingActivityWrites(
  items: readonly Activity[],
  writes: readonly PendingActivityWrite[],
  date: CalendarDate,
  knownActivities: ReadonlyMap<string, Activity> = new Map(),
): Activity[] {
  const byId = new Map(items.map((activity) => [activity.id, activity]));
  for (const write of writes) {
    if (write.kind === "create") {
      // The server may hold it already: a save is resent when its first answer never arrived.
      byId.delete(write.activity.id);
      byId.set(write.activity.id, newActivity(write.activity, write.submittedAt));
    } else if (write.kind === "delete") {
      byId.delete(write.activityId);
    } else {
      const current = byId.get(write.activityId) ?? knownActivities.get(write.activityId);
      if (current) {
        byId.set(current.id, changedActivity(current, write.changes, write.submittedAt));
      }
    }
  }
  return [...byId.values()].filter((activity) => activity.date === date);
}
