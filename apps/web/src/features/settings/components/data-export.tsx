"use client";

import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { useExportDownload } from "../api/use-export-download";
import { EXPORT_DATASETS } from "../export-file";

/** One CSV download per kind of data, so each opens straight in a spreadsheet. */
export function DataExport() {
  const download = useExportDownload();
  const pendingDataset = download.isPending ? download.variables : undefined;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink/75">
        Download your data as CSV files that open in any spreadsheet app. Money is in normal units
        next to its currency.
      </p>
      {download.isError ? (
        <FormAlert>We could not prepare that file. Please try again.</FormAlert>
      ) : null}
      <ul className="grid grid-cols-2 gap-2" aria-label="CSV downloads">
        {EXPORT_DATASETS.map(({ dataset, label }) => (
          <li key={dataset}>
            <Button
              variant="secondary"
              className="w-full whitespace-nowrap"
              isPending={pendingDataset === dataset}
              pendingLabel="Preparing…"
              disabled={download.isPending}
              aria-label={`Download ${label} as CSV`}
              onClick={() => {
                download.mutate(dataset);
              }}
            >
              {label}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
