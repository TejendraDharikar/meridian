import { createHash, randomBytes } from "node:crypto";
import { errors as joseErrors, jwtVerify, SignJWT } from "jose";
import { UnauthorizedError } from "../errors/app-errors.js";
import type { Clock } from "../lib/clock.js";

const ALGORITHM = "HS256";
const ISSUER = "meridian-api";
const AUDIENCE = "meridian-web";
const REFRESH_TOKEN_BYTES = 32;
const MS_PER_SECOND = 1000;

export interface TokenServiceConfig {
  accessTokenSecret: string;
  accessTokenTtlSeconds: number;
}

export interface IssuedAccessToken {
  token: string;
  /** The token's `exp`, so the mobile app knows when to refresh (ADR 0026). */
  expiresAt: Date;
}

export interface GeneratedRefreshToken {
  /** Goes to the user's cookie only. */
  token: string;
  /** Goes to the database only. */
  tokenHash: string;
}

/** Issues and checks tokens. Pure crypto: no database access. */
export class TokenService {
  private readonly key: Uint8Array;

  constructor(
    private readonly config: TokenServiceConfig,
    private readonly clock: Clock,
  ) {
    this.key = new TextEncoder().encode(config.accessTokenSecret);
  }

  /** Signs a short-lived JWT whose subject is the user ID. */
  async issueAccessToken(userId: string): Promise<IssuedAccessToken> {
    const issuedAtSeconds = Math.floor(this.clock.now().getTime() / MS_PER_SECOND);
    const expiresAtSeconds = issuedAtSeconds + this.config.accessTokenTtlSeconds;
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setAudience(AUDIENCE)
      .setIssuedAt(issuedAtSeconds)
      .setExpirationTime(expiresAtSeconds)
      .sign(this.key);
    return { token, expiresAt: new Date(expiresAtSeconds * MS_PER_SECOND) };
  }

  /** Returns the user ID from a valid access token, or throws UnauthorizedError. */
  async verifyAccessToken(token: string): Promise<string> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        algorithms: [ALGORITHM],
        issuer: ISSUER,
        audience: AUDIENCE,
        currentDate: this.clock.now(),
      });
      if (!payload.sub) throw new UnauthorizedError("Access token has no subject");
      return payload.sub;
    } catch (error) {
      if (error instanceof UnauthorizedError) throw error;
      if (error instanceof joseErrors.JOSEError) {
        throw new UnauthorizedError("Access token is invalid or expired", { cause: error });
      }
      throw error;
    }
  }

  generateRefreshToken(): GeneratedRefreshToken {
    const token = randomBytes(REFRESH_TOKEN_BYTES).toString("base64url");
    return { token, tokenHash: this.hashRefreshToken(token) };
  }

  /** SHA-256 is enough here: the token is 256 random bits, so it cannot be guessed or brute-forced. */
  hashRefreshToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
