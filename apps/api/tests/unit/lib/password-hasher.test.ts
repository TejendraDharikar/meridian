import { describe, expect, it } from "vitest";
import { Argon2PasswordHasher } from "../../../src/lib/password-hasher.js";

const hasher = new Argon2PasswordHasher();

describe("Argon2PasswordHasher", () => {
  it("produces an argon2id hash that verifies", async () => {
    const hash = await hasher.hash("correct horse battery");

    expect(hash).toMatch(/^\$argon2id\$/);
    expect(await hasher.verify(hash, "correct horse battery")).toBe(true);
  });

  it("rejects the wrong password", async () => {
    const hash = await hasher.hash("correct horse battery");

    expect(await hasher.verify(hash, "wrong horse battery")).toBe(false);
  });

  it("salts each hash", async () => {
    expect(await hasher.hash("same password")).not.toBe(await hasher.hash("same password"));
  });
});
