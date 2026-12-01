import { ConflictError, UnauthorizedError, ValidationError } from "../errors/app-errors.js";
import type { PasswordHasher } from "../lib/password-hasher.js";
import type { UserRecord, UserRepository } from "../repositories/user.repository.js";
import type { CodeMailer } from "./code-mailer.js";
import { invalidCodeError, normalizeEmail } from "./email-rules.js";
import type { AuthResult } from "./session.js";
import type { SessionService } from "./session.service.js";
import type { VerificationCodeService } from "./verification-code.service.js";

export interface AccountServiceDependencies {
  users: UserRepository;
  passwords: PasswordHasher;
  codes: VerificationCodeService;
  mailer: CodeMailer;
  sessions: SessionService;
}

/** The request field a wrong password is reported against, so the form can mark it. */
type PasswordField = "currentPassword" | "password";

/**
 * Account changes made from Settings: password, email and deleting the account (ADR 0017). Each
 * asks for the current password, so an unlocked device is not enough to take an account over.
 */
export class AccountService {
  constructor(private readonly deps: AccountServiceDependencies) {}

  /**
   * Sets a new password, logs out every other device and starts a fresh session here (a changed
   * password often means the old one leaked). The account's email gets a notice.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthResult> {
    const user = await this.requireUser(userId);
    await this.checkPassword(user, currentPassword, "currentPassword");
    await this.deps.users.updatePasswordHash(userId, await this.deps.passwords.hash(newPassword));
    await this.deps.sessions.endAll(userId, "PASSWORD_CHANGE");
    this.deps.mailer.sendNoticeInBackground({ kind: "passwordChanged" }, user.email);
    return { user, session: await this.deps.sessions.start(userId) };
  }

  /**
   * Emails a code to the new address. The code is bound to that address, so it cannot confirm any
   * other. Nothing changes until the code is entered.
   */
  async requestEmailChange(
    userId: string,
    newEmail: string,
    currentPassword: string,
  ): Promise<{ email: string }> {
    const user = await this.requireUser(userId);
    await this.checkPassword(user, currentPassword, "currentPassword");
    const normalized = normalizeEmail(newEmail);
    if (normalized === user.email) {
      throw new ValidationError("That is already your email.", [
        { path: "/body/newEmail", message: "is already your email" },
      ]);
    }
    if (await this.deps.users.findByEmail(normalized)) throw emailTakenError();
    const code = await this.deps.codes.issue(userId, "EMAIL_CHANGE", normalized);
    if (code) this.deps.mailer.sendInBackground("emailChange", normalized, code);
    return { email: normalized };
  }

  /** Checks the code sent to the new address and switches to it. The old address gets a notice. */
  async confirmEmailChange(userId: string, newEmail: string, code: string): Promise<UserRecord> {
    const user = await this.requireUser(userId);
    const normalized = normalizeEmail(newEmail);
    const ticket = await this.deps.codes.redeem(userId, "EMAIL_CHANGE", code, normalized);
    if (!ticket || !(await this.deps.codes.spendTicket("EMAIL_CHANGE", ticket))) {
      throw invalidCodeError();
    }
    try {
      const updated = await this.deps.users.updateEmail(userId, normalized);
      this.deps.mailer.sendNoticeInBackground(
        { kind: "emailChanged", newEmail: normalized },
        user.email,
      );
      return updated;
    } catch (error) {
      if (error instanceof ConflictError) throw emailTakenError();
      throw error;
    }
  }

  /** Deletes the account and everything in it. Cascading foreign keys remove the user's rows. */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const user = await this.requireUser(userId);
    await this.checkPassword(user, password, "password");
    await this.deps.users.delete(userId);
  }

  private async requireUser(userId: string): Promise<UserRecord> {
    const user = await this.deps.users.findById(userId);
    if (!user) throw new UnauthorizedError("Session user no longer exists");
    return user;
  }

  /**
   * A wrong password is a 400 on its field, not a 401: the session is fine, and a 401 would make
   * the web app think the user was logged out.
   */
  private async checkPassword(
    user: UserRecord,
    password: string,
    field: PasswordField,
  ): Promise<void> {
    const isCorrect =
      user.passwordHash !== null && (await this.deps.passwords.verify(user.passwordHash, password));
    if (!isCorrect) {
      throw new ValidationError("That password is incorrect.", [
        { path: `/body/${field}`, message: "is incorrect" },
      ]);
    }
  }
}

function emailTakenError(): ConflictError {
  return new ConflictError("Another account already uses this email.");
}
