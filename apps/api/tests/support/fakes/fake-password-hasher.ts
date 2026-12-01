import type { PasswordHasher } from "../../../src/lib/password-hasher.js";

/** Fast, reversible stand-in for argon2 so service tests stay quick. */
export class FakePasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return Promise.resolve(`hashed:${password}`);
  }

  verify(hash: string, password: string): Promise<boolean> {
    return Promise.resolve(hash === `hashed:${password}`);
  }
}
