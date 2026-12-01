import { beforeEach, describe, expect, it } from "vitest";
import { UnauthorizedError } from "../../../src/errors/app-errors.js";
import {
  type AuthFixture,
  createAuthFixture,
  createVerifiedUser,
} from "../../support/auth-fixture.js";

const EMAIL = "asha@example.com";
const PASSWORD = "a-long-enough-password";

let fixture: AuthFixture;

beforeEach(() => {
  fixture = createAuthFixture();
});

async function loginError(email: string, password: string): Promise<unknown> {
  return fixture.auth.login(email, password).catch((error: unknown) => error);
}

describe("AuthService.login", () => {
  it("starts a new session, ignoring email case", async () => {
    const { user } = await createVerifiedUser(fixture);

    const result = await fixture.auth.login("ASHA@example.com", PASSWORD);

    expect(result.user.id).toBe(user.id);
    expect(fixture.refreshTokens.activeTokensFor(user.id)).toHaveLength(2);
  });

  it("gives one identical error for a wrong password, an unknown email and an unfinished sign-up", async () => {
    await createVerifiedUser(fixture);
    await fixture.registration.register({ email: "pending@example.com", displayName: "P" });

    const errors = [
      await loginError(EMAIL, "wrong-password"),
      await loginError("nobody@example.com", PASSWORD),
      await loginError("pending@example.com", PASSWORD),
    ];

    for (const error of errors) {
      expect(error).toBeInstanceOf(UnauthorizedError);
      expect((error as Error).message).toBe("Email or password is incorrect");
    }
  });
});
