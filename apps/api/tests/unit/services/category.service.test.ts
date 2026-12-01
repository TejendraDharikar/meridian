import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { CategoryService } from "../../../src/services/category.service.js";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_CATEGORY_COLOR,
} from "../../../src/services/default-categories.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";

const USER = "user-1";
const OTHER_USER = "user-2";

let repository: InMemoryCategoryRepository;
let service: CategoryService;

beforeEach(() => {
  repository = new InMemoryCategoryRepository();
  service = new CategoryService(repository);
});

describe("create", () => {
  it("trims the name and uses the default colour when none is given", async () => {
    const category = await service.create(USER, { kind: "ACTIVITY", name: "  Yoga " });

    expect(category).toMatchObject({ name: "Yoga", color: DEFAULT_CATEGORY_COLOR });
  });

  it("rejects a blank name", async () => {
    await expect(service.create(USER, { kind: "ACTIVITY", name: "   " })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("rejects a duplicate name of the same kind", async () => {
    await service.create(USER, { kind: "ACTIVITY", name: "Yoga" });

    await expect(service.create(USER, { kind: "ACTIVITY", name: "Yoga" })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(service.create(USER, { kind: "EXPENSE", name: "Yoga" })).resolves.toBeDefined();
  });
});

describe("list", () => {
  it("pages through the user's categories by name and filters by kind", async () => {
    for (const name of ["Charlie", "Alpha", "Bravo"]) {
      await service.create(USER, { kind: "ACTIVITY", name });
    }
    await service.create(USER, { kind: "EXPENSE", name: "Aardvark" });
    await service.create(OTHER_USER, { kind: "ACTIVITY", name: "Abacus" });

    const first = await service.list(USER, { kind: "ACTIVITY", limit: 2 });
    const second = await service.list(USER, {
      kind: "ACTIVITY",
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    });

    expect(first.items.map((category) => category.name)).toEqual(["Alpha", "Bravo"]);
    expect(second.items.map((category) => category.name)).toEqual(["Charlie"]);
    expect(second.nextCursor).toBeNull();
  });

  it("rejects a cursor it did not issue", async () => {
    await expect(service.list(USER, { cursor: "garbage", limit: 10 })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("update and delete", () => {
  it("renames and recolours a category", async () => {
    const category = await service.create(USER, { kind: "ACTIVITY", name: "Yoga" });

    const updated = await service.update(USER, category.id, {
      name: " Pilates ",
      color: "#000000",
    });

    expect(updated).toMatchObject({ name: "Pilates", color: "#000000" });
  });

  it("treats another user's category as not found", async () => {
    const category = await service.create(OTHER_USER, { kind: "ACTIVITY", name: "Yoga" });

    await expect(service.update(USER, category.id, { name: "Mine" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.delete(USER, category.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(repository.findById(OTHER_USER, category.id)).resolves.not.toBeNull();
  });

  it("deletes a category", async () => {
    const category = await service.create(USER, { kind: "ACTIVITY", name: "Yoga" });

    await service.delete(USER, category.id);

    await expect(repository.findById(USER, category.id)).resolves.toBeNull();
  });
});

describe("createDefaults", () => {
  it("creates the starter set once, even when called twice", async () => {
    await service.createDefaults(USER);
    await service.createDefaults(USER);

    const page = await service.list(USER, { limit: 100 });
    expect(page.items).toHaveLength(DEFAULT_CATEGORIES.length);
  });
});
