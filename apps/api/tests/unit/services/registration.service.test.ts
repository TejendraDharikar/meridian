import { beforeEach, describe, expect, it } from "vitest";
import {
  ConflictError,
  UnauthorizedError,
  ValidationError,
} from "../../../src/errors/app-errors.js";
import { RESEND_COOLDOWN_MS } from "../../../src/services/verification-code.service.js";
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

function register(displayName = " Asha ") {
  return fixture.registration.register({ email: "Asha@Example.com", displayName });
}

async function verify(): Promise<string> {
  return fixture.registration.verifyEmail(EMAIL, fixture.email.latestCodeFor(EMAIL));
}

function onlyUser() {
  return [...fixture.users.users.values()][0];
}

describe("step 1: register", () => {
  it("creates a pending account with no password, emails a code and starts no session", async () => {
    expect(await register()).toEqual({ email: EMAIL });

    expect(onlyUser()).toMatchObject({ email: EMAIL, displayName: "Asha", passwordHash: null });
    expect(fixture.email.latestCodeFor(EMAIL)).toMatch(/^\d{6}$/);
    expect(fixture.refreshTokens.tokens).toHaveLength(0);
  });

  it("refreshes an unfinished sign-up instead of rejecting it", async () => {
    await register("Squatter");
    fixture.clock.advanceMs(RESEND_COOLDOWN_MS);

    await register("Real Asha");

    expect(fixture.users.users.size).toBe(1);
    expect(onlyUser()?.displayName).toBe("Real Asha");
    expect(fixture.email.countSentTo(EMAIL)).toBe(2);
  });

  it("rejects an email whose account has finished sign-up", async () => {
    await createVerifiedUser(fixture);

    await expect(register()).rejects.toBeInstanceOf(ConflictError);
  });

  it("rejects an unknown time zone before creating anything", async () => {
    await expect(
      fixture.registration.register({ email: EMAIL, displayName: "A", timeZone: "Mars/Olympus" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fixture.users.users.size).toBe(0);
  });
});

describe("step 2: verifyEmail", () => {
  it("marks the email verified and returns a ticket, but no session yet", async () => {
    await register();

    const ticket = await verify();

    expect(ticket).toBeTruthy();
    expect(onlyUser()?.emailVerifiedAt).toEqual(fixture.clock.now());
    expect(fixture.refreshTokens.tokens).toHaveLength(0);
  });

  it("gives the same error for a wrong code and an unknown email", async () => {
    await register();
    const code = fixture.email.latestCodeFor(EMAIL);
    const wrong = code === "000000" ? "111111" : "000000";

    for (const attempt of [
      fixture.registration.verifyEmail(EMAIL, wrong),
      fixture.registration.verifyEmail("nobody@example.com", code),
    ]) {
      await expect(attempt).rejects.toMatchObject({
        constructor: ValidationError,
        fieldErrors: [{ path: "/body/code" }],
      });
    }
  });
});

describe("step 3: completeRegistration", () => {
  it("sets the password, starts a session and makes login work", async () => {
    await register();

    const { user, session } = await fixture.registration.completeRegistration(
      await verify(),
      PASSWORD,
    );

    await expect(fixture.tokens.verifyAccessToken(session.accessToken)).resolves.toBe(user.id);
    await expect(fixture.auth.login(EMAIL, PASSWORD)).resolves.toBeDefined();
  });

  it("gives the new account its starter categories", async () => {
    await register();

    const { user } = await fixture.registration.completeRegistration(await verify(), PASSWORD);

    const page = await fixture.categories.list(user.id, { kind: "ACTIVITY", limit: 50 });
    expect(page.items.map((category) => category.name)).toEqual([
      "Exercise",
      "Home",
      "Study",
      "Work",
    ]);
  });

  it("refuses a missing, made-up or reused ticket", async () => {
    await register();
    const ticket = await verify();
    await fixture.registration.completeRegistration(ticket, PASSWORD);

    await expect(
      fixture.registration.completeRegistration(ticket, "another-password!"),
    ).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(
      fixture.registration.completeRegistration("made-up", PASSWORD),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});

describe("resendVerificationCode", () => {
  it("sends to an unfinished sign-up, at most once a minute", async () => {
    await register();

    await fixture.registration.resendVerificationCode(EMAIL);
    expect(fixture.email.countSentTo(EMAIL)).toBe(1);

    fixture.clock.advanceMs(RESEND_COOLDOWN_MS);
    await fixture.registration.resendVerificationCode(EMAIL);
    expect(fixture.email.countSentTo(EMAIL)).toBe(2);
  });

  it("answers the same and sends nothing for unknown or finished accounts", async () => {
    await createVerifiedUser(fixture);
    const sentBefore = fixture.email.sent.length;
    fixture.clock.advanceMs(RESEND_COOLDOWN_MS);

    await expect(
      fixture.registration.resendVerificationCode("Nobody@Example.com"),
    ).resolves.toEqual({
      email: "nobody@example.com",
    });
    await fixture.registration.resendVerificationCode(EMAIL);

    expect(fixture.email.sent).toHaveLength(sentBefore);
  });
});
