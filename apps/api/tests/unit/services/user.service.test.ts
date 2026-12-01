import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";
import { UnauthorizedError, ValidationError } from "../../../src/errors/app-errors.js";
import { UserService } from "../../../src/services/user.service.js";

let users: InMemoryUserRepository;
let service: UserService;

beforeEach(() => {
  users = new InMemoryUserRepository();
  service = new UserService(users);
});

function createUser() {
  return users.create({ email: "a@b.test", displayName: "A" });
}

describe("UserService", () => {
  it("returns the current user", async () => {
    const user = await createUser();

    await expect(service.getCurrentUser(user.id)).resolves.toMatchObject({ email: "a@b.test" });
  });

  it("treats a deleted user as logged out", async () => {
    await expect(service.getCurrentUser("missing")).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(service.updateCurrentUser("missing", { displayName: "X" })).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("updates settings and trims the display name", async () => {
    const user = await createUser();

    const updated = await service.updateCurrentUser(user.id, {
      displayName: " Asha ",
      timeZone: "Europe/London",
      currency: "GBP",
    });

    expect(updated).toMatchObject({
      displayName: "Asha",
      timeZone: "Europe/London",
      currency: "GBP",
    });
  });

  it("rejects an unknown time zone without saving anything", async () => {
    const user = await createUser();

    await expect(
      service.updateCurrentUser(user.id, { displayName: "New", timeZone: "Nowhere/Land" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect((await users.findById(user.id))?.displayName).toBe("A");
  });
});
