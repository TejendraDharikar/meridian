import { applyColumns, moveCard, toBoardColumns } from "@/features/projects/board";
import { makeProject } from "@tests/support/project-fixtures";

const A = makeProject({ id: "a", status: "PENDING", position: 1 });
const B = makeProject({ id: "b", status: "PENDING", position: 0 });
const X = makeProject({ id: "x", status: "ONGOING", position: 0 });

describe("board helpers", () => {
  it("groups projects into columns by position", () => {
    expect(toBoardColumns([A, B, X])).toEqual({ PENDING: ["b", "a"], ONGOING: ["x"], DONE: [] });
  });

  it("moves cards like the API: within, across, and past the end", () => {
    const columns = toBoardColumns([A, B, X]);

    expect(moveCard(columns, "b", "PENDING", 1).PENDING).toEqual(["a", "b"]);
    expect(moveCard(columns, "a", "ONGOING", 0)).toEqual({
      PENDING: ["b"],
      ONGOING: ["a", "x"],
      DONE: [],
    });
    expect(moveCard(columns, "a", "DONE", 99).DONE).toEqual(["a"]);
  });

  it("rewrites status and position to match the columns", () => {
    const moved = applyColumns([A, B, X], moveCard(toBoardColumns([A, B, X]), "a", "ONGOING", 1));

    expect(moved.map((project) => [project.id, project.status, project.position])).toEqual([
      ["b", "PENDING", 0],
      ["x", "ONGOING", 0],
      ["a", "ONGOING", 1],
    ]);
  });
});
