import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { encodeCursor } from "../../../src/lib/cursor.js";
import type { ProjectStatus } from "../../../src/services/project-board.js";
import { ProjectService } from "../../../src/services/project.service.js";
import { InMemoryProjectRepository } from "../../support/fakes/in-memory-project.repository.js";

const USER = "user-1";
const OTHER_USER = "user-2";

let service: ProjectService;

beforeEach(() => {
  service = new ProjectService(new InMemoryProjectRepository());
});

function create(title: string, status?: ProjectStatus, owner = USER) {
  return service.create(owner, { title, status });
}

async function board(userId = USER) {
  const page = await service.list(userId, { limit: 100 });
  return page.items.map(
    (project) => `${project.status}:${String(project.position)}:${project.title}`,
  );
}

describe("create", () => {
  it("adds to the end of Pending by default, trimming the title", async () => {
    await create("First");
    const second = await service.create(USER, { title: "  Second ", description: "  " });

    expect(second).toMatchObject({
      title: "Second",
      description: null,
      status: "PENDING",
      position: 1,
    });
  });

  it("adds to the end of another column when asked", async () => {
    await create("Pending one");
    await expect(create("Ongoing one", "ONGOING")).resolves.toMatchObject({ position: 0 });
  });

  it("rejects a blank title", async () => {
    await expect(create("   ")).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("move", () => {
  it("reorders within a column and across columns, keeping positions gap-free", async () => {
    const a = await create("A");
    await create("B");
    await create("C");
    await create("X", "ONGOING");

    await service.move(USER, a.id, "PENDING", 2);
    expect(await board()).toEqual(["PENDING:0:B", "PENDING:1:C", "PENDING:2:A", "ONGOING:0:X"]);

    await service.move(USER, a.id, "ONGOING", 0);
    expect(await board()).toEqual(["PENDING:0:B", "PENDING:1:C", "ONGOING:0:A", "ONGOING:1:X"]);
  });

  it("places a card last when the position is past the end", async () => {
    const a = await create("A");
    await create("X", "DONE");

    await expect(service.move(USER, a.id, "DONE", 99)).resolves.toMatchObject({
      status: "DONE",
      position: 1,
    });
  });

  it("treats another user's project as not found and leaves it alone", async () => {
    const theirs = await create("Theirs", "PENDING", OTHER_USER);

    await expect(service.move(USER, theirs.id, "DONE", 0)).rejects.toBeInstanceOf(NotFoundError);
    expect(await board(OTHER_USER)).toEqual(["PENDING:0:Theirs"]);
  });

  it("rejects a negative or fractional position", async () => {
    const a = await create("A");

    await expect(service.move(USER, a.id, "DONE", -1)).rejects.toBeInstanceOf(ValidationError);
    await expect(service.move(USER, a.id, "DONE", 1.5)).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("update and delete", () => {
  it("edits the title and clears the description with null", async () => {
    const a = await service.create(USER, { title: "A", description: "Notes" });

    await expect(
      service.update(USER, a.id, { title: " Renamed ", description: null }),
    ).resolves.toMatchObject({ title: "Renamed", description: null, position: 0 });
  });

  it("closes the gap a deleted project leaves", async () => {
    await create("A");
    const b = await create("B");
    await create("C");

    await service.delete(USER, b.id);

    expect(await board()).toEqual(["PENDING:0:A", "PENDING:1:C"]);
  });

  it("treats another user's project as not found", async () => {
    const theirs = await create("Theirs", "PENDING", OTHER_USER);

    await expect(service.update(USER, theirs.id, { title: "Mine" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.delete(USER, theirs.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("list", () => {
  it("returns the board in column then position order, a page at a time, across columns", async () => {
    await create("D", "DONE");
    await create("O", "ONGOING");
    await create("P1");
    await create("P2");

    const first = await service.list(USER, { limit: 3 });
    const second = await service.list(USER, { limit: 3, cursor: first.nextCursor ?? undefined });

    expect(first.items.map((project) => project.title)).toEqual(["P1", "P2", "O"]);
    expect(second.items.map((project) => project.title)).toEqual(["D"]);
    expect(second.nextCursor).toBeNull();
  });

  it("filters by column and rejects a cursor it did not issue", async () => {
    await create("P");
    await create("O", "ONGOING");

    const ongoing = await service.list(USER, { status: "ONGOING", limit: 10 });
    expect(ongoing.items.map((project) => project.title)).toEqual(["O"]);
    await expect(
      service.list(USER, { cursor: encodeCursor(["LATER", "0", "id"]), limit: 10 }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.list(USER, { cursor: encodeCursor(["PENDING", "-1", "id"]), limit: 10 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
