import { z } from "zod";
import type { CalendarDate } from "@/lib/dates";
import { ACTIVITY_WRITE } from "./activity-writes";
import type { Activity } from "./use-today";

/**
 * Activity saves still waiting to reach the server (ADR 0028), and how Today looks once they land.
 * The screen lays them over the server's data instead of writing them into the cache, so a
 * refetch can never wipe one, and one the server refuses simply disappears. A trimmed copy of the
 * website's pending-activity-writes.ts: the phone only adds and ticks.
 */

// Waiting saves are restored from the phone, so their variables are read, not trusted.
const newActivitySchema = z.object({
  id: z.string(),
  date: z.string(),
  title: z.string(),
  minutes: z.number().optional(),
});

const tickSchema = z.object({
  params: z.object({ path: z.object({ activityId: z.string() }) }),
  body: z.object({ isDone: z.boolean() }),
});

export type PendingActivityWrite =
  | { kind: "create"; activity: z.infer<typeof newActivitySchema>; submittedAt: number }
  | { kind: "tick"; activityId: string; isDone: boolean; submittedAt: number };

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
    const parsed = tickSchema.safeParse(variables);
    if (!parsed.success) return undefined;
    const { params, body } = parsed.data;
    return { kind: "tick", activityId: params.path.activityId, isDone: body.isDone, submittedAt };
  }
  return undefined;
}

function newActivity(activity: z.infer<typeof newActivitySchema>, submittedAt: number): Activity {
  const createdAt = new Date(submittedAt).toISOString();
  return {
    id: activity.id,
    date: activity.date,
    title: activity.title,
    categoryId: null,
    minutes: activity.minutes ?? 0,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** The server's rule: `doneAt` is set on the first tick and cleared on untick. */
function tickedActivity(activity: Activity, isDone: boolean, submittedAt: number): Activity {
  const at = new Date(submittedAt).toISOString();
  return { ...activity, isDone, doneAt: isDone ? (activity.doneAt ?? at) : null, updatedAt: at };
}

/** A day's activities as they will be once every waiting save lands, in the server's order. */
export function withPendingActivityWrites(
  items: readonly Activity[],
  writes: readonly PendingActivityWrite[],
  date: CalendarDate,
): Activity[] {
  let result = [...items];
  for (const write of writes) {
    if (write.kind === "create") {
      // The server may hold it already: a save is resent when its first answer never arrived.
      result = result.filter((activity) => activity.id !== write.activity.id);
      if (write.activity.date === date) result.push(newActivity(write.activity, write.submittedAt));
    } else {
      result = result.map((activity) =>
        activity.id === write.activityId
          ? tickedActivity(activity, write.isDone, write.submittedAt)
          : activity,
      );
    }
  }
  return result;
}
