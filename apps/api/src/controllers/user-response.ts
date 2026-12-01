import type { Schemas } from "../http/contract-types.js";
import type { UserRecord } from "../repositories/user.repository.js";

/** The public view of a user. Never includes the password hash. */
export function toUserResponse(user: UserRecord): Schemas["User"] {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timeZone: user.timeZone,
    currency: user.currency,
    createdAt: user.createdAt.toISOString(),
  };
}
