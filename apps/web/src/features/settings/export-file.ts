import type { components } from "@meridian/contract";

export type ExportDataset = components["schemas"]["ExportDataset"];

/** Every dataset, in the order Settings lists them, with a label for each button. */
export const EXPORT_DATASETS: readonly { dataset: ExportDataset; label: string }[] = [
  { dataset: "activities", label: "Activities" },
  { dataset: "transactions", label: "Transactions" },
  { dataset: "plans", label: "Plans" },
  { dataset: "projects", label: "Projects" },
  { dataset: "metric-entries", label: "Metric values" },
  { dataset: "workouts", label: "Workouts" },
  { dataset: "body-profile", label: "Body details" },
];

const FILE_NAME_PATTERN = /filename="?([^";]+)"?/;

/** The file name from a Content-Disposition header, or a sensible one if it is missing. */
export function exportFileName(contentDisposition: string | null, dataset: ExportDataset): string {
  const match = contentDisposition ? FILE_NAME_PATTERN.exec(contentDisposition) : null;
  return match?.[1] ?? `meridian-${dataset}.csv`;
}

/** Hands a downloaded file to the browser's normal "save" flow. */
export function saveFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
