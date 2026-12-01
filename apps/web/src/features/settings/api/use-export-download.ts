"use client";

import { useMutation } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import { type ExportDataset, exportFileName, saveFile } from "../export-file";

/**
 * Downloads one dataset as CSV. It goes through the API client rather than a plain link, so an
 * expired session is refreshed first instead of the download failing with 401.
 */
export function useExportDownload() {
  const api = useApiClient();
  return useMutation({
    mutationFn: async (dataset: ExportDataset) => {
      // Repeats due since Money was last opened belong in the file too (ADR 0021).
      if (dataset === "transactions") {
        const applied = await api.fetchClient.POST("/v1/recurring-transactions/apply-due");
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (applied.error) throw applied.error;
      }
      const { data, error, response } = await api.fetchClient.GET("/v1/export/{dataset}", {
        params: { path: { dataset } },
        parseAs: "blob",
      });
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      saveFile(data, exportFileName(response.headers.get("Content-Disposition"), dataset));
    },
  });
}
