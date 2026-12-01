import { NotFoundError } from "../errors/app-errors.js";
import type { Clock } from "../lib/clock.js";
import type { PasswordHasher } from "../lib/password-hasher.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type { CodeMailer } from "./code-mailer.js";
import { invalidCodeError, invalidTicketError, normalizeEmail } from "./email-rules.js";
import type { AuthResult } from "./session.js";
import type { SessionService } from "./session.service.js";
import type { VerificationCodeService } from "./verification-code.service.js";

export interface PasswordResetServiceDependencies {
  users: UserRepository;
  passwords: PasswordHasher;
  codes: VerificationCodeService;
  mailer: CodeMailer;
  sessions: SessionService;
  clock: Clock;
}

/** Forgot password in three steps: (1) email, (2) the emailed code, (3) a new password. */
export class PasswordResetService {
  constructor(private readonly deps: PasswordResetServiceDependencies) {}

  /**
   * Step 1: emails a reset code. An unknown email is reported (ADR 0014) so a typo is caught
   * at once; sign-up already reveals finished accounts, so hiding it here protected little.
   */
  async requestReset(email: string): Promise<{ email: string }> {
    const normalized = normalizeEmail(email);
    const user = await this.deps.users.findByEmail(normalized);
    if (!user) throw new NotFoundError("No account uses this email.");
    const code = await this.deps.codes.issue(user.id, "PASSWORD_RESET");
    if (code) this.deps.mailer.sendInBackground("passwordReset", normalized, code);
    return { email: normalized };
  }

  /** Step 2: checks the code and returns a ticket for step 3. */
  async verifyCode(email: string, code: string): Promise<string> {
    const user = await this.deps.users.findByEmail(normalizeEmail(email));
    const ticket = user ? await this.deps.codes.redeem(user.id, "PASSWORD_RESET", code) : null;
    if (!ticket) throw invalidCodeError();
    return ticket;
  }

  /**
   * Step 3: sets the new password, ends every existing session (a reset often means the old
   * password leaked), marks the email verified (the code proved it) and starts a fresh session.
   */
  async confirmReset(ticket: string, newPassword: string): Promise<AuthResult> {
    const userId = await this.deps.codes.spendTicket("PASSWORD_RESET", ticket);
    if (!userId) throw invalidTicketError();
    await this.deps.users.updatePasswordHash(userId, await this.deps.passwords.hash(newPassword));
    await this.deps.sessions.endAll(userId, "PASSWORD_RESET");
    const user = await this.deps.users.markEmailVerified(userId, this.deps.clock.now());
    return { user, session: await this.deps.sessions.start(userId) };
  }
}
