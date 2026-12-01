import argon2 from "argon2";

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** Constant-time check of a password against a stored hash. */
  verify(hash: string, password: string): Promise<boolean>;
}

/** argon2id with the library's default parameters, which exceed OWASP minimums. */
export class Argon2PasswordHasher implements PasswordHasher {
  hash(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password);
  }
}
