import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataExport } from "@/features/settings/components/data-export";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const OBJECT_URL = "blob:meridian-test";
let savedFiles: string[];
const revokeObjectURL = vi.fn();

beforeEach(() => {
  savedFiles = [];
  // jsdom has no object URLs or real downloads; record what would be saved instead.
  URL.createObjectURL = vi.fn(() => OBJECT_URL);
  URL.revokeObjectURL = revokeObjectURL;
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    savedFiles.push(this.download);
  });
});

afterEach(() => {
  // jsdom defines neither, so removing them restores it exactly.
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  vi.restoreAllMocks();
});

describe("DataExport", () => {
  it("downloads a dataset under the name the server gives it", async () => {
    server.use(
      http.get(
        apiUrl("/v1/export/:dataset"),
        ({ params }) =>
          new HttpResponse("title\r\nTrek\r\n", {
            headers: {
              "Content-Type": "text/csv; charset=utf-8",
              "Content-Disposition": `attachment; filename=meridian-${String(params.dataset)}-2026-11-29.csv`,
            },
          }),
      ),
    );
    renderWithProviders(<DataExport />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Download Plans as CSV" }));

    await waitFor(() => {
      expect(savedFiles).toEqual(["meridian-plans-2026-11-29.csv"]);
    });
    expect(revokeObjectURL).toHaveBeenCalledWith(OBJECT_URL);
  });

  it("says so when the file cannot be prepared, and saves nothing", async () => {
    server.use(
      http.get(apiUrl("/v1/export/:dataset"), () =>
        HttpResponse.json(problem(500, "Internal Server Error"), {
          status: 500,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderWithProviders(<DataExport />);

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Download Metric values as CSV" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("could not prepare that file");
    expect(savedFiles).toEqual([]);
  });

  it("records repeats due before exporting transactions, and only then", async () => {
    const calls: string[] = [];
    server.use(
      http.post(apiUrl("/v1/recurring-transactions/apply-due"), () => {
        calls.push("apply-due");
        return HttpResponse.json({ recorded: 1 });
      }),
      http.get(apiUrl("/v1/export/:dataset"), ({ params }) => {
        calls.push(`export ${String(params.dataset)}`);
        return new HttpResponse("date\r\n", {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename=meridian-${String(params.dataset)}.csv`,
          },
        });
      }),
    );
    renderWithProviders(<DataExport />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Download Transactions as CSV" }));
    await waitFor(() => {
      expect(savedFiles).toHaveLength(1);
    });
    await user.click(screen.getByRole("button", { name: "Download Plans as CSV" }));
    await waitFor(() => {
      expect(savedFiles).toHaveLength(2);
    });

    expect(calls).toEqual(["apply-due", "export transactions", "export plans"]);
  });
});
