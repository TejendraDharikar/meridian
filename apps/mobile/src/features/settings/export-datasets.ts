import type { components } from "@meridian/contract";

// Copied from apps/web/src/features/settings/export-file.ts. Keep the two the same; share them on a
// third copy.

export type ExportDataset = components["schemas"]["ExportDataset"];

/** Every dataset, in the order Settings lists them. */
export const EXPORT_DATASETS: readonly { value: ExportDataset; label: string }[] = [
  { value: "activities", label: "Activities" },
  { value: "transactions", label: "Transactions" },
  { value: "plans", label: "Plans" },
  { value: "projects", label: "Projects" },
  { value: "metric-entries", label: "Metric values" },
  { value: "workouts", label: "Workouts" },
  { value: "body-profile", label: "Body details" },
];

const FILE_NAME_PATTERN = /filename="?([^";]+)"?/;

/** The file name from a Content-Disposition header, or a sensible one if it is missing. */
export function exportFileName(contentDisposition: string | null, dataset: ExportDataset): string {
  const match = contentDisposition ? FILE_NAME_PATTERN.exec(contentDisposition) : null;
  return match?.[1] ?? `meridian-${dataset}.csv`;
}
