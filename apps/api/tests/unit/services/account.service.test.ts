import { beforeEach, describe, expect, it } from "vitest";
import {
  ConflictError,
  UnauthorizedError,
  ValidationError,
} from "../../../src/errors/app-errors.js";
import {
  type AuthFixture,
  createAuthFixture,
  createVerifiedUser,
} from "../../support/auth-fixture.js";

const EMAIL = "asha@example.com";
const NEW_EMAIL = "asha.new@example.com";
const PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-brand-new-password!";

let fixture: AuthFixture;

beforeEach(() => {
  fixture = createAuthFixture();
});

/** The field a ValidationError points at, e.g. "/body/currentPassword". */
async function failingField(promise: Promise<unknown>): Promise<string | undefined> {
  const error: unknown = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(ValidationError);
  return error instanceof ValidationError ? error.fieldErrors[0]?.path : undefined;
}

describe("changePassword", () => {
  it("sets the new password, ends every other session, starts one here and sends a notice", async () => {
    const { user, session: oldSession } = await createVerifiedUser(fixture);

    const result = await fixture.account.changePassword(user.id, PASSWORD, NEW_PASSWORD);

    await expect(fixture.sessions.refresh(oldSession.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
    await expect(fixture.sessions.refresh(result.session.refreshToken)).resolves.toBeDefined();
    await expect(fixture.auth.login(EMAIL, PASSWORD)).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(fixture.auth.login(EMAIL, NEW_PASSWORD)).resolves.toBeDefined();
    expect(fixture.email.sent.at(-1)).toMatchObject({
      to: EMAIL,
      subject: "Your Meridian password was changed",
    });
  });

  it("refuses a wrong current password on its field and changes nothing", async () => {
    const { user } = await createVerifiedUser(fixture);
    const sentBefore = fixture.email.sent.length;

    expect(
      await failingField(fixture.account.changePassword(user.id, "not-my-password", NEW_PASSWORD)),
    ).toBe("/body/currentPassword");
    await expect(fixture.auth.login(EMAIL, PASSWORD)).resolves.toBeDefined();
    expect(fixture.email.sent).toHaveLength(sentBefore);
  });
});

describe("email change", () => {
  it("sends a code to the new address, then switches to it and tells the old address", async () => {
    const { user } = await createVerifiedUser(fixture);

    await expect(
      fixture.account.requestEmailChange(user.id, " Asha.New@Example.com ", PASSWORD),
    ).resolves.toEqual({ email: NEW_EMAIL });
    expect(fixture.email.sent.at(-1)?.subject).toBe("Confirm your new email for Meridian");

    const updated = await fixture.account.confirmEmailChange(
      user.id,
      NEW_EMAIL,
      fixture.email.latestCodeFor(NEW_EMAIL),
    );

    expect(updated.email).toBe(NEW_EMAIL);
    await expect(fixture.auth.login(NEW_EMAIL, PASSWORD)).resolves.toBeDefined();
    const notice = fixture.email.sent.at(-1);
    expect(notice).toMatchObject({ to: EMAIL, subject: "Your Meridian email was changed" });
    expect(notice?.text).toContain(NEW_EMAIL);
  });

  it("only accepts the code for the address it was sent to", async () => {
    const { user } = await createVerifiedUser(fixture);
    await fixture.account.requestEmailChange(user.id, NEW_EMAIL, PASSWORD);
    const code = fixture.email.latestCodeFor(NEW_EMAIL);

    expect(
      await failingField(fixture.account.confirmEmailChange(user.id, "someone@else.com", code)),
    ).toBe("/body/code");
    expect((await fixture.users.findById(user.id))?.email).toBe(EMAIL);
  });

  it("refuses a wrong password, the current email and an email another account uses", async () => {
    const { user } = await createVerifiedUser(fixture);
    await createVerifiedUser(fixture, { email: "taken@example.com" });

    expect(
      await failingField(fixture.account.requestEmailChange(user.id, NEW_EMAIL, "wrong-password")),
    ).toBe("/body/currentPassword");
    expect(await failingField(fixture.account.requestEmailChange(user.id, EMAIL, PASSWORD))).toBe(
      "/body/newEmail",
    );
    await expect(
      fixture.account.requestEmailChange(user.id, "taken@example.com", PASSWORD),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("refuses a wrong code and leaves the email alone", async () => {
    const { user } = await createVerifiedUser(fixture);
    await fixture.account.requestEmailChange(user.id, NEW_EMAIL, PASSWORD);
    const code = fixture.email.latestCodeFor(NEW_EMAIL);

    expect(
      await failingField(
        fixture.account.confirmEmailChange(
          user.id,
          NEW_EMAIL,
          code === "000000" ? "111111" : "000000",
        ),
      ),
    ).toBe("/body/code");
    expect((await fixture.users.findById(user.id))?.email).toBe(EMAIL);
  });

  it("reports a conflict when another account took the address before the code was entered", async () => {
    const { user } = await createVerifiedUser(fixture);
    await fixture.account.requestEmailChange(user.id, NEW_EMAIL, PASSWORD);
    const code = fixture.email.latestCodeFor(NEW_EMAIL);
    await createVerifiedUser(fixture, { email: NEW_EMAIL });

    await expect(
      fixture.account.confirmEmailChange(user.id, NEW_EMAIL, code),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("deleteAccount", () => {
  it("deletes the user, so they can no longer log in", async () => {
    const { user } = await createVerifiedUser(fixture);

    await fixture.account.deleteAccount(user.id, PASSWORD);

    await expect(fixture.users.findById(user.id)).resolves.toBeNull();
    await expect(fixture.auth.login(EMAIL, PASSWORD)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("refuses a wrong password on its field and keeps the account", async () => {
    const { user } = await createVerifiedUser(fixture);

    expect(await failingField(fixture.account.deleteAccount(user.id, "wrong-password"))).toBe(
      "/body/password",
    );
    await expect(fixture.users.findById(user.id)).resolves.not.toBeNull();
  });
});
