import { z } from "zod";
import { isCalendarDate } from "@/lib/calendar-date";
import { parseMetricValue } from "./metric-values";

// Mirror MetricName and MetricUnit in openapi.yaml; the API enforces them too.
export const MAX_NAME_LENGTH = 60;
export const MAX_UNIT_LENGTH = 20;

/** A goal field may be left blank; otherwise it must be a value the API accepts. */
const optionalGoalField = z
  .string()
  .refine((text) => text.trim() === "" || parseMetricValue(text) !== null, "Enter a number");

/** A blank goal field is no goal on that side. */
export function parseGoalField(text: string): number | null {
  return text.trim() === "" ? null : parseMetricValue(text);
}

export const metricFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter a name")
      .max(MAX_NAME_LENGTH, `Use at most ${String(MAX_NAME_LENGTH)} characters`),
    unit: z
      .string()
      .trim()
      .max(MAX_UNIT_LENGTH, `Use at most ${String(MAX_UNIT_LENGTH)} characters`),
    goalMin: optionalGoalField,
    goalMax: optionalGoalField,
  })
  .refine(
    ({ goalMin, goalMax }) => {
      const low = parseGoalField(goalMin);
      const high = parseGoalField(goalMax);
      return low === null || high === null || low <= high;
    },
    { path: ["goalMax"], error: "Enter a value at or above the lower goal" },
  );

export type MetricFormValues = z.infer<typeof metricFormSchema>;

const valueField = z
  .string()
  .refine((text) => parseMetricValue(text) !== null, "Enter a number, such as 7.5");

export const entryValueSchema = z.object({ value: valueField });
export type EntryValueValues = z.infer<typeof entryValueSchema>;

/** A day and a value. The latest allowed day is checked by the form, which knows today. */
export const entryFormSchema = z.object({
  date: z.string().refine(isCalendarDate, "Enter a date"),
  value: valueField,
});
export type EntryFormValues = z.infer<typeof entryFormSchema>;
