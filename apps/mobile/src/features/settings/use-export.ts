import { useMutation } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useServices } from "@/lib/services";
import { type ExportDataset, exportFileName } from "./export-datasets";

/** Tells spreadsheet apps the file is UTF-8, so Nepali text is read right. */
const BYTE_ORDER_MARK = "\uFEFF";

/** Reading an answer as text drops the mark the server put in front; this puts it back. */
function withByteOrderMark(csv: string): string {
  return csv.startsWith(BYTE_ORDER_MARK) ? csv : BYTE_ORDER_MARK + csv;
}

export type ExportTarget = "save" | "share";

interface ExportRequest {
  dataset: ExportDataset;
  target: ExportTarget;
}

/**
 * Fetches one dataset as CSV and saves or shares it. Answers with the file's name once it is saved,
 * and with undefined when there is nothing to report: it was shared, or the picker was closed.
 */
export function useExport() {
  const { api, exportFiles } = useServices();
  return useMutation({
    mutationFn: async ({ dataset, target }: ExportRequest): Promise<string | undefined> => {
      // Repeats due since Money was last opened belong in the file too (ADR 0021).
      if (dataset === "transactions") {
        throwIfProblem(await api.POST("/v1/recurring-transactions/apply-due"));
      }
      const answer = await api.GET("/v1/export/{dataset}", {
        params: { path: { dataset } },
        parseAs: "text",
      });
      const csv = withByteOrderMark(dataOrThrow(answer));
      const fileName = exportFileName(answer.response.headers.get("Content-Disposition"), dataset);
      if (target === "save") return (await exportFiles.save(fileName, csv)) ? fileName : undefined;
      await exportFiles.share(fileName, csv);
      return undefined;
    },
  });
}
