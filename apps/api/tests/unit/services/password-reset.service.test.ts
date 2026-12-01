import { beforeEach, describe, expect, it } from "vitest";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../../src/errors/app-errors.js";
import {
  type AuthFixture,
  createAuthFixture,
  createVerifiedUser,
} from "../../support/auth-fixture.js";

const EMAIL = "asha@example.com";
const OLD_PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-brand-new-password!";

let fixture: AuthFixture;

beforeEach(() => {
  fixture = createAuthFixture();
});

async function ticketForReset(): Promise<string> {
  await fixture.passwordReset.requestReset(EMAIL);
  return fixture.passwordReset.verifyCode(EMAIL, fixture.email.latestCodeFor(EMAIL));
}

describe("step 1: requestReset", () => {
  it("emails a reset code to an existing account", async () => {
    await createVerifiedUser(fixture);

    await fixture.passwordReset.requestReset("ASHA@example.com");

    expect(fixture.email.sent.at(-1)?.subject).toBe("Reset your Meridian password");
  });

  it("reports an unknown email as not found and sends nothing", async () => {
    await expect(fixture.passwordReset.requestReset("nobody@example.com")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(fixture.email.sent).toHaveLength(0);
  });

  it("emails a code to an account that never finished sign-up, so reset can complete it", async () => {
    await fixture.registration.register({ email: EMAIL, displayName: "Asha" });

    await fixture.passwordReset.requestReset(EMAIL);

    expect(fixture.email.sent.at(-1)?.subject).toBe("Reset your Meridian password");
  });
});

describe("step 2: verifyCode", () => {
  it("returns a ticket for the right code and changes nothing yet", async () => {
    await createVerifiedUser(fixture);

    await expect(ticketForReset()).resolves.toBeTruthy();
    await expect(fixture.auth.login(EMAIL, OLD_PASSWORD)).resolves.toBeDefined();
  });

  it("rejects a wrong code, an unknown email and a sign-up code", async () => {
    await fixture.registration.register({ email: EMAIL, displayName: "Asha" });
    const signUpCode = fixture.email.latestCodeFor(EMAIL);
    await fixture.passwordReset.requestReset(EMAIL);
    const resetCode = fixture.email.latestCodeFor(EMAIL);

    await expect(
      fixture.passwordReset.verifyCode(EMAIL, resetCode === "000000" ? "111111" : "000000"),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      fixture.passwordReset.verifyCode("nobody@example.com", resetCode),
    ).rejects.toBeInstanceOf(ValidationError);
    if (signUpCode !== resetCode) {
      await expect(fixture.passwordReset.verifyCode(EMAIL, signUpCode)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }
  });
});

describe("step 3: confirmReset", () => {
  it("changes the password, ends every other session and starts a new one", async () => {
    const { user, session: oldSession } = await createVerifiedUser(fixture);

    const result = await fixture.passwordReset.confirmReset(await ticketForReset(), NEW_PASSWORD);

    await expect(fixture.sessions.refresh(oldSession.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
    await expect(fixture.auth.login(EMAIL, OLD_PASSWORD)).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(fixture.auth.login(EMAIL, NEW_PASSWORD)).resolves.toBeDefined();
    await expect(fixture.tokens.verifyAccessToken(result.session.accessToken)).resolves.toBe(
      user.id,
    );
  });

  it("finishes an abandoned sign-up, since the code proves the email", async () => {
    await fixture.registration.register({ email: EMAIL, displayName: "Asha" });

    const { user } = await fixture.passwordReset.confirmReset(await ticketForReset(), NEW_PASSWORD);

    expect(user.emailVerifiedAt).not.toBeNull();
    await expect(fixture.auth.login(EMAIL, NEW_PASSWORD)).resolves.toBeDefined();
  });

  it("refuses a reused ticket and a sign-up ticket", async () => {
    await fixture.registration.register({ email: EMAIL, displayName: "Asha" });
    const signUpTicket = await fixture.registration.verifyEmail(
      EMAIL,
      fixture.email.latestCodeFor(EMAIL),
    );
    const resetTicket = await ticketForReset();
    await fixture.passwordReset.confirmReset(resetTicket, NEW_PASSWORD);

    await expect(
      fixture.passwordReset.confirmReset(resetTicket, NEW_PASSWORD),
    ).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(
      fixture.passwordReset.confirmReset(signUpTicket, NEW_PASSWORD),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
