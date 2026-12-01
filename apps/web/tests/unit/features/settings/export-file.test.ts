import { describe, expect, it } from "vitest";
import { exportFileName } from "@/features/settings/export-file";

describe("exportFileName", () => {
  it("reads the name with or without quotes, and falls back when it is missing", () => {
    expect(exportFileName("attachment; filename=meridian-plans-2026-11-29.csv", "plans")).toBe(
      "meridian-plans-2026-11-29.csv",
    );
    expect(exportFileName('attachment; filename="meridian-plans.csv"', "plans")).toBe(
      "meridian-plans.csv",
    );
    expect(exportFileName(null, "metric-entries")).toBe("meridian-metric-entries.csv");
    expect(exportFileName("attachment", "plans")).toBe("meridian-plans.csv");
  });
});
