import { randomUUID } from "node:crypto";
import { UnauthorizedError } from "../errors/app-errors.js";
import type { Clock } from "../lib/clock.js";
import type {
  RefreshTokenRecord,
  RefreshTokenRepository,
  RefreshTokenRevokedReason,
} from "../repositories/refresh-token.repository.js";
import type { Session } from "./session.js";
import type { TokenService } from "./token.service.js";

const MS_PER_DAY = 86_400_000;
const INVALID_REFRESH = "Session has expired. Please log in again.";

export interface SessionServiceConfig {
  refreshTokenTtlDays: number;
  /** How long after rotation an old refresh token gets a plain 401 instead of revoking its family. */
  refreshReuseGraceMs: number;
}

export interface SessionServiceDependencies {
  refreshTokens: RefreshTokenRepository;
  tokens: TokenService;
  clock: Clock;
  config: SessionServiceConfig;
}

/** Starts, rotates and ends sessions (one refresh-token family per login). */
export class SessionService {
  constructor(private readonly deps: SessionServiceDependencies) {}

  /** A new session in a new family, for a user who just proved who they are. */
  async start(userId: string): Promise<Session> {
    const refresh = this.deps.tokens.generateRefreshToken();
    const refreshTokenExpiresAt = this.refreshExpiryFrom(this.deps.clock.now());
    await this.deps.refreshTokens.create({
      userId,
      tokenHash: refresh.tokenHash,
      familyId: randomUUID(),
      expiresAt: refreshTokenExpiresAt,
    });
    const access = await this.deps.tokens.issueAccessToken(userId);
    return {
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken: refresh.token,
      refreshTokenExpiresAt,
    };
  }

  /**
   * Swaps a refresh token for a new session in the same family.
   * Presenting an already-rotated token after the grace window means it was probably stolen,
   * so the whole family is revoked and every holder must log in again.
   */
  async refresh(refreshToken: string): Promise<Session> {
    const now = this.deps.clock.now();
    const current = await this.findByToken(refreshToken);
    if (!current || current.expiresAt <= now) {
      throw new UnauthorizedError(INVALID_REFRESH);
    }
    if (current.revokedAt) {
      await this.handleRevokedTokenUse(current, now);
      throw new UnauthorizedError(INVALID_REFRESH);
    }

    const replacement = this.deps.tokens.generateRefreshToken();
    const refreshTokenExpiresAt = this.refreshExpiryFrom(now);
    const rotated = await this.deps.refreshTokens.rotate(
      current.id,
      {
        userId: current.userId,
        tokenHash: replacement.tokenHash,
        familyId: current.familyId,
        expiresAt: refreshTokenExpiresAt,
      },
      now,
    );
    if (!rotated) {
      // Another request rotated this token a moment ago; it gets the new session, this one does not.
      throw new UnauthorizedError(INVALID_REFRESH);
    }
    const access = await this.deps.tokens.issueAccessToken(current.userId);
    return {
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt,
      refreshToken: replacement.token,
      refreshTokenExpiresAt,
    };
  }

  /** Ends one session family. Unknown or already-revoked tokens are ignored: logout always succeeds. */
  async end(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const current = await this.findByToken(refreshToken);
    if (!current || current.revokedAt) return;
    await this.deps.refreshTokens.revokeFamily(
      current.userId,
      current.familyId,
      "LOGOUT",
      this.deps.clock.now(),
    );
  }

  /** Ends every session of a user on every device. */
  async endAll(userId: string, reason: RefreshTokenRevokedReason): Promise<void> {
    await this.deps.refreshTokens.revokeAllForUser(userId, reason, this.deps.clock.now());
  }

  private findByToken(refreshToken: string): Promise<RefreshTokenRecord | null> {
    return this.deps.refreshTokens.findByHash(this.deps.tokens.hashRefreshToken(refreshToken));
  }

  private async handleRevokedTokenUse(token: RefreshTokenRecord, now: Date): Promise<void> {
    const revokedAt = token.revokedAt ?? now;
    const isWithinGrace =
      token.revokedReason === "ROTATED" &&
      now.getTime() - revokedAt.getTime() <= this.deps.config.refreshReuseGraceMs;
    if (isWithinGrace) return;
    await this.deps.refreshTokens.revokeFamily(token.userId, token.familyId, "REUSE_DETECTED", now);
  }

  private refreshExpiryFrom(now: Date): Date {
    return new Date(now.getTime() + this.deps.config.refreshTokenTtlDays * MS_PER_DAY);
  }
}
