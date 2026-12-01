import { NotFoundError, UnauthorizedError } from "../errors/app-errors.js";
import type {
  UserProfileChanges,
  UserRecord,
  UserRepository,
} from "../repositories/user.repository.js";
import { assertValidLocaleSettings } from "./profile-rules.js";

export class UserService {
  constructor(private readonly users: UserRepository) {}

  /** The logged-in user. A valid token for a deleted user is treated as logged out. */
  async getCurrentUser(userId: string): Promise<UserRecord> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedError("Session user no longer exists");
    return user;
  }

  async updateCurrentUser(userId: string, changes: UserProfileChanges): Promise<UserRecord> {
    assertValidLocaleSettings(changes);
    const trimmed =
      changes.displayName === undefined
        ? changes
        : { ...changes, displayName: changes.displayName.trim() };
    try {
      return await this.users.updateProfile(userId, trimmed);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw new UnauthorizedError("Session user no longer exists", { cause: error });
      }
      throw error;
    }
  }
}
