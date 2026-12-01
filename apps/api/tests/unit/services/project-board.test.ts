import { describe, expect, it } from "vitest";
import { applyMove, clampPosition, positionChanges } from "../../../src/services/project-board.js";

const BOARD = { PENDING: ["a", "b", "c"], ONGOING: ["x", "y"], DONE: [] };

describe("applyMove", () => {
  it.each([
    ["down within a column", "a", "PENDING", 2, ["b", "c", "a"]],
    ["up within a column", "c", "PENDING", 0, ["c", "a", "b"]],
    ["onto its own place", "b", "PENDING", 1, ["a", "b", "c"]],
    ["past the end of its column", "a", "PENDING", 99, ["b", "c", "a"]],
  ] as const)("moves %s", (_case, id, status, position, expected) => {
    expect(applyMove(BOARD, id, "PENDING", status, position).PENDING).toEqual(expected);
  });

  it("moves across columns, taking the card out of the old one", () => {
    const after = applyMove(BOARD, "b", "PENDING", "ONGOING", 1);

    expect(after).toEqual({ PENDING: ["a", "c"], ONGOING: ["x", "b", "y"], DONE: [] });
  });

  it("places a card first, last, or in an empty column", () => {
    expect(applyMove(BOARD, "c", "PENDING", "ONGOING", 0).ONGOING).toEqual(["c", "x", "y"]);
    expect(applyMove(BOARD, "c", "PENDING", "ONGOING", 50).ONGOING).toEqual(["x", "y", "c"]);
    expect(applyMove(BOARD, "c", "PENDING", "DONE", 3).DONE).toEqual(["c"]);
  });
});

describe("positionChanges", () => {
  it("lists only the rows that moved", () => {
    const after = applyMove(BOARD, "a", "PENDING", "ONGOING", 1);

    expect(positionChanges(BOARD, after)).toEqual([
      { id: "b", status: "PENDING", position: 0 },
      { id: "c", status: "PENDING", position: 1 },
      { id: "a", status: "ONGOING", position: 1 },
      { id: "y", status: "ONGOING", position: 2 },
    ]);
  });

  it("is empty when nothing moves", () => {
    expect(positionChanges(BOARD, applyMove(BOARD, "b", "PENDING", "PENDING", 1))).toEqual([]);
  });
});

describe("clampPosition", () => {
  it("keeps positions inside the column", () => {
    expect(clampPosition(-3, 4)).toBe(0);
    expect(clampPosition(9, 4)).toBe(4);
    expect(clampPosition(2, 4)).toBe(2);
  });
});
