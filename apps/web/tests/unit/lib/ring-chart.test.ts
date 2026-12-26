import { describe, expect, it } from "vitest";
import { buildRing, formatShare, groupSmallSlices, type RingSlice } from "@/lib/ring-chart";

const slice = (label: string, value: number): RingSlice => ({
  key: label,
  label,
  value,
  color: "red",
});
const summary = (slices: readonly RingSlice[]) => slices.map(({ label, value }) => [label, value]);

describe("buildRing", () => {
  it("places each slice where the one before it ends", () => {
    const { total, segments } = buildRing([slice("A", 50), slice("B", 30), slice("C", 20)]);
    expect(total).toBe(100);
    expect(segments.map(({ start, share }) => [start, share])).toEqual([
      [0, 0.5],
      [0.5, 0.3],
      [0.8, 0.2],
    ]);
  });

  it("leaves out amounts that are not part of the whole", () => {
    const { total, segments } = buildRing([slice("A", 40), slice("B", 0), slice("Refund", -10)]);
    expect(total).toBe(40);
    expect(segments.map(({ label, share }) => [label, share])).toEqual([["A", 1]]);
  });

  it("is empty without any amounts", () => {
    expect(buildRing([slice("A", 0)])).toEqual({ total: 0, segments: [] });
  });
});

describe("groupSmallSlices", () => {
  it("sorts a few slices and keeps them all", () => {
    expect(summary(groupSmallSlices([slice("A", 20), slice("B", 80)], "grey"))).toEqual([
      ["B", 80],
      ["A", 20],
    ]);
  });

  it("joins the smallest when there are too many, and says what they are", () => {
    const many = [30, 20, 15, 12, 10, 8, 5].map((value, index) =>
      slice(String.fromCharCode(65 + index), value),
    );
    const grouped = groupSmallSlices(many, "grey");
    expect(grouped).toHaveLength(6);
    expect(grouped.at(-1)).toMatchObject({
      label: "Other",
      value: 13,
      color: "grey",
      detail: "F, G",
    });
  });

  it("joins slices too thin to see, but keeps the name of a single one", () => {
    const thin = [slice("A", 97), slice("B", 2), slice("C", 1)];
    expect(summary(groupSmallSlices(thin, "grey"))).toEqual([
      ["A", 97],
      ["Other", 3],
    ]);
    expect(summary(groupSmallSlices([slice("A", 99), slice("B", 1)], "grey"))).toEqual([
      ["A", 99],
      ["B", 1],
    ]);
  });
});

describe("formatShare", () => {
  it("rounds to whole percent without calling a sliver nothing", () => {
    expect([0, 0.004, 0.254, 1].map(formatShare)).toEqual(["0%", "<1%", "25%", "100%"]);
  });
});
