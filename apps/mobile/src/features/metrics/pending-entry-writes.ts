import { z } from "zod";
import type { CalendarDate } from "@/lib/dates";
import { ENTRY_WRITE } from "./entry-writes";
import type { MetricEntry } from "./types";

/** A logged or removed value still waiting to reach the server; a null value removes the day. */
export interface PendingEntryWrite {
  metricId: string;
  date: CalendarDate;
  value: number | null;
  submittedAt: number;
}

// Waiting saves are restored from the phone, so their variables are read, not trusted.
const removeSchema = z.object({
  params: z.object({ path: z.object({ metricId: z.string(), date: z.string() }) }),
});
const saveSchema = removeSchema.extend({ body: z.object({ value: z.number() }) });

/** One waiting save from its mutation's name and variables; undefined for any other save. */
export function readPendingEntryWrite(
  name: unknown,
  variables: unknown,
  submittedAt: number,
): PendingEntryWrite | undefined {
  if (name === ENTRY_WRITE.save) {
    const parsed = saveSchema.safeParse(variables);
    if (!parsed.success) return undefined;
    return { ...parsed.data.params.path, value: parsed.data.body.value, submittedAt };
  }
  if (name === ENTRY_WRITE.remove) {
    const parsed = removeSchema.safeParse(variables);
    if (!parsed.success) return undefined;
    return { ...parsed.data.params.path, value: null, submittedAt };
  }
  return undefined;
}

/** The entry as the server will report it: an existing day keeps its ID and gets the new value. */
function savedEntry(
  existing: MetricEntry | undefined,
  { metricId, date, submittedAt }: PendingEntryWrite,
  value: number,
): MetricEntry {
  const updatedAt = new Date(submittedAt).toISOString();
  if (existing) return { ...existing, value, updatedAt };
  return { id: `pending-${date}`, metricId, date, value, createdAt: updatedAt, updatedAt };
}

/** A metric's entries, oldest first, as they will be once every waiting save lands. */
export function withPendingEntryWrites(
  entries: readonly MetricEntry[],
  writes: readonly PendingEntryWrite[],
  metricId: string,
): MetricEntry[] {
  const byDate = new Map(entries.map((entry) => [entry.date, entry]));
  for (const write of writes) {
    if (write.metricId !== metricId) continue;
    if (write.value === null) byDate.delete(write.date);
    else byDate.set(write.date, savedEntry(byDate.get(write.date), write, write.value));
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}
