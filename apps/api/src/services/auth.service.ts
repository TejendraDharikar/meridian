import { UnauthorizedError } from "../errors/app-errors.js";
import type { PasswordHasher } from "../lib/password-hasher.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { normalizeEmail } from "./email-rules.js";
import type { AuthResult } from "./session.js";
import type { SessionService } from "./session.service.js";

const INVALID_CREDENTIALS = "Email or password is incorrect";
// Hashed once and verified against when there is no password to check, so login takes the
// same time whether or not the account exists or has finished sign-up.
const TIMING_DUMMY_PASSWORD = "timing-dummy-password-not-used-by-anyone";

export interface AuthServiceDependencies {
  users: UserRepository;
  passwords: PasswordHasher;
  sessions: SessionService;
}

/** Email and password login. */
export class AuthService {
  private dummyPasswordHash: Promise<string> | undefined;

  constructor(private readonly deps: AuthServiceDependencies) {}

  /**
   * Starts a session for correct credentials. Accounts that never finished sign-up have no
   * password, so they get the same 401 as an unknown email.
   */
  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.deps.users.findByEmail(normalizeEmail(email));
    if (!user?.passwordHash) {
      await this.deps.passwords.verify(await this.getDummyPasswordHash(), password);
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    if (!(await this.deps.passwords.verify(user.passwordHash, password))) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    return { user, session: await this.deps.sessions.start(user.id) };
  }

  private getDummyPasswordHash(): Promise<string> {
    this.dummyPasswordHash ??= this.deps.passwords.hash(TIMING_DUMMY_PASSWORD);
    return this.dummyPasswordHash;
  }
}
