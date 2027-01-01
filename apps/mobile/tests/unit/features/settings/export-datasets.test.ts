import { exportFileName } from "@/features/settings/export-datasets";

describe("exportFileName", () => {
  it("uses the server's file name", () => {
    expect(exportFileName('attachment; filename="meridian-plans-2026-12-30.csv"', "plans")).toBe(
      "meridian-plans-2026-12-30.csv",
    );
  });

  it("falls back to the dataset's name", () => {
    expect(exportFileName(null, "plans")).toBe("meridian-plans.csv");
  });
});
