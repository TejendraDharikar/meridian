import { z } from "zod";
import type { CalendarDate } from "@/lib/calendar-date";
import { ACTIVITY_WRITE } from "./api/activity-writes";
import type { Activity, ActivityDaySummary } from "./types";

/**
 * Saves of activities still waiting to reach the server (ADR 0025, step 4), and how Today looks
 * once they land. The screen lays them over the server's data instead of writing them into the
 * cache, so a refetch can never wipe one, and one the server refuses simply disappears.
 */

// Waiting saves are restored from the device, so their variables are read, not trusted.
const newActivitySchema = z.object({
  id: z.string(),
  date: z.string(),
  title: z.string(),
  categoryId: z.string().optional(),
  minutes: z.number().optional(),
  isDone: z.boolean().optional(),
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
  const isDone = activity.isDone ?? false;
  return {
    id: activity.id,
    date: activity.date,
    title: activity.title,
    categoryId: activity.categoryId ?? null,
    minutes: activity.minutes ?? 0,
    isDone,
    doneAt: isDone ? createdAt : null,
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
 * A day's activities as they will be once every waiting save lands, in the server's order (oldest
 * first). `knownActivities` are activities cached for other days, so one moved here from another
 * day can be shown too.
 */
export function withPendingActivityWrites(
  items: readonly Activity[],
  writes: readonly PendingActivityWrite[],
  date: CalendarDate,
  knownActivities: ReadonlyMap<string, Activity> = new Map(),
): Activity[] {
  let result = [...items];
  for (const write of writes) {
    if (write.kind === "create") {
      // The server may hold it already: a save is resent when its first answer never arrived.
      result = result.filter((activity) => activity.id !== write.activity.id);
      if (write.activity.date === date) result.push(newActivity(write.activity, write.submittedAt));
    } else if (write.kind === "delete") {
      result = result.filter((activity) => activity.id !== write.activityId);
    } else {
      const current =
        result.find((activity) => activity.id === write.activityId) ??
        knownActivities.get(write.activityId);
      if (!current) continue;
      const changed = changedActivity(current, write.changes, write.submittedAt);
      const others = result.filter((activity) => activity.id !== write.activityId);
      const wasHere = others.length !== result.length;
      if (changed.date !== date) {
        result = others;
      } else if (wasHere) {
        result = result.map((activity) => (activity.id === changed.id ? changed : activity));
      } else {
        result = [...others, changed];
      }
    }
  }
  return result;
}

/** A day's progress worked out from its activities, as the server does. */
export function summarizeDay(date: CalendarDate, items: readonly Activity[]): ActivityDaySummary {
  const done = items.filter((activity) => activity.isDone);
  const sumMinutes = (activities: readonly Activity[]) =>
    activities.reduce((total, activity) => total + activity.minutes, 0);
  return {
    date,
    totalCount: items.length,
    doneCount: done.length,
    minutesLogged: sumMinutes(done),
    minutesPlanned: sumMinutes(items),
  };
}

/** IDs of the activities a waiting save will add, change or remove. */
export function waitingActivityIds(writes: readonly PendingActivityWrite[]): Set<string> {
  return new Set(
    writes.map((write) => (write.kind === "create" ? write.activity.id : write.activityId)),
  );
}
