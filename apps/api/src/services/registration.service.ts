import { ConflictError, UnauthorizedError } from "../errors/app-errors.js";
import type { Clock } from "../lib/clock.js";
import type { PasswordHasher } from "../lib/password-hasher.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type { CategoryService } from "./category.service.js";
import type { ExerciseService } from "./exercise.service.js";
import type { CodeMailer } from "./code-mailer.js";
import { invalidCodeError, invalidTicketError, normalizeEmail } from "./email-rules.js";
import { assertValidLocaleSettings } from "./profile-rules.js";
import type { AuthResult } from "./session.js";
import type { SessionService } from "./session.service.js";
import type { VerificationCodeService } from "./verification-code.service.js";

export interface RegistrationInput {
  email: string;
  displayName: string;
  timeZone?: string | undefined;
  currency?: string | undefined;
}

export interface RegistrationServiceDependencies {
  users: UserRepository;
  passwords: PasswordHasher;
  codes: VerificationCodeService;
  mailer: CodeMailer;
  sessions: SessionService;
  categories: CategoryService;
  exercises: ExerciseService;
  clock: Clock;
}

/**
 * Sign-up in three steps: (1) name and email, (2) the emailed code, (3) a password.
 * The account only becomes usable once step 3 is done.
 */
export class RegistrationService {
  constructor(private readonly deps: RegistrationServiceDependencies) {}

  /**
   * Step 1: creates a pending account and emails a code. Starting again before choosing a password
   * refreshes the pending details, so nobody can block an address by registering it first.
   */
  async register(input: RegistrationInput): Promise<{ email: string }> {
    assertValidLocaleSettings(input);
    const email = normalizeEmail(input.email);
    const existing = await this.deps.users.findByEmail(email);
    if (existing?.passwordHash) {
      throw new ConflictError("An account with this email already exists");
    }

    const details = {
      displayName: input.displayName.trim(),
      ...(input.timeZone ? { timeZone: input.timeZone } : {}),
      ...(input.currency ? { currency: input.currency } : {}),
    };
    let userId: string;
    if (existing) {
      await this.deps.users.replacePendingRegistration(existing.id, details);
      userId = existing.id;
    } else {
      userId = (await this.deps.users.create({ email, ...details })).id;
    }

    await this.sendVerificationCode(userId, email);
    return { email };
  }

  /** Step 2: checks the code, marks the email verified and returns a ticket for step 3. */
  async verifyEmail(email: string, code: string): Promise<string> {
    const user = await this.deps.users.findByEmail(normalizeEmail(email));
    if (!user || user.passwordHash) throw invalidCodeError();
    const ticket = await this.deps.codes.redeem(user.id, "EMAIL_VERIFICATION", code);
    if (!ticket) throw invalidCodeError();
    await this.deps.users.markEmailVerified(user.id, this.deps.clock.now());
    return ticket;
  }

  /**
   * Step 3: sets the password with the ticket from step 2, gives the account its starter
   * categories and exercises, and starts the first session.
   */
  async completeRegistration(ticket: string, password: string): Promise<AuthResult> {
    const userId = await this.deps.codes.spendTicket("EMAIL_VERIFICATION", ticket);
    if (!userId) throw invalidTicketError();
    const user = await this.deps.users.findById(userId);
    if (!user) throw invalidTicketError();
    if (user.passwordHash)
      throw new UnauthorizedError("Sign-up is already finished. Log in instead.");

    const passwordHash = await this.deps.passwords.hash(password);
    await this.deps.users.updatePasswordHash(userId, passwordHash);
    await this.deps.categories.createDefaults(userId);
    await this.deps.exercises.createDefaults(userId);
    return { user: { ...user, passwordHash }, session: await this.deps.sessions.start(userId) };
  }

  /** Emails a fresh code for an unfinished sign-up. Says nothing about whether the account exists. */
  async resendVerificationCode(email: string): Promise<{ email: string }> {
    const normalized = normalizeEmail(email);
    const user = await this.deps.users.findByEmail(normalized);
    if (user && !user.passwordHash) {
      await this.sendVerificationCode(user.id, normalized);
    }
    return { email: normalized };
  }

  private async sendVerificationCode(userId: string, email: string): Promise<void> {
    const code = await this.deps.codes.issue(userId, "EMAIL_VERIFICATION");
    if (code) this.deps.mailer.sendInBackground("emailVerification", email, code);
  }
}
