import type { ExportFiles } from "@/lib/export-files";

interface ExportedFile {
  fileName: string;
  csv: string;
}

/** Keeps exported files in memory. Set `isPickerClosed` to close the folder picker unanswered. */
export function createFakeExportFiles({ isPickerClosed = false } = {}) {
  const saved: ExportedFile[] = [];
  const shared: ExportedFile[] = [];
  const exportFiles: ExportFiles = {
    save: (fileName, csv) => {
      if (!isPickerClosed) saved.push({ fileName, csv });
      return Promise.resolve(!isPickerClosed);
    },
    share: (fileName, csv) => {
      shared.push({ fileName, csv });
      return Promise.resolve();
    },
    forget: () => {
      shared.length = 0;
      return Promise.resolve();
    },
  };
  return { exportFiles, saved, shared };
}
