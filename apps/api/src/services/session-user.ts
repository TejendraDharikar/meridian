import { UnauthorizedError } from "../errors/app-errors.js";
import type { UserRecord, UserRepository } from "../repositories/user.repository.js";

/** The logged-in user's row. A valid token for a deleted user is treated as logged out. */
export async function requireSessionUser(
  users: UserRepository,
  userId: string,
): Promise<UserRecord> {
  const user = await users.findById(userId);
  if (!user) throw new UnauthorizedError("Session user no longer exists");
  return user;
}
