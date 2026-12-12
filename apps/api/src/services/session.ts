import type { UserRecord } from "../repositories/user.repository.js";

/** Tokens for one logged-in browser or phone. Controllers send them as cookies or in the body. */
export interface Session {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

/** A user who has just logged in, plus the session to put in their cookies. */
export interface AuthResult {
  user: UserRecord;
  session: Session;
}
