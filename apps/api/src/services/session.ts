import type { UserRecord } from "../repositories/user.repository.js";

/** Tokens for one logged-in browser. Controllers turn this into cookies. */
export interface Session {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

/** A user who has just logged in, plus the session to put in their cookies. */
export interface AuthResult {
  user: UserRecord;
  session: Session;
}
