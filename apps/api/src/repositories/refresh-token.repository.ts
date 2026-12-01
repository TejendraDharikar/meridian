import type { PrismaClient } from "../db/prisma-client.js";
import type { RefreshTokenRevokedReason } from "../generated/prisma/enums.js";

export type { RefreshTokenRevokedReason };

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  revokedReason: RefreshTokenRevokedReason | null;
}

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
}

export interface RefreshTokenRepository {
  create(token: NewRefreshToken): Promise<void>;
  /** Refresh looks the token up by its hash, before the user is known. */
  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  /**
   * Marks `currentTokenId` as rotated and stores its replacement, atomically.
   * Returns false if the current token was already revoked (a concurrent refresh won the race).
   */
  rotate(currentTokenId: string, replacement: NewRefreshToken, at: Date): Promise<boolean>;
  /** Revokes every still-active token in a family. */
  revokeFamily(
    userId: string,
    familyId: string,
    reason: RefreshTokenRevokedReason,
    at: Date,
  ): Promise<void>;
  /** Revokes every still-active token of a user, across all families (all devices). */
  revokeAllForUser(userId: string, reason: RefreshTokenRevokedReason, at: Date): Promise<void>;
}

const REFRESH_TOKEN_FIELDS = {
  id: true,
  userId: true,
  familyId: true,
  expiresAt: true,
  revokedAt: true,
  revokedReason: true,
} as const;

export class PrismaRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(token: NewRefreshToken): Promise<void> {
    await this.prisma.refreshToken.create({ data: token, select: { id: true } });
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: REFRESH_TOKEN_FIELDS,
    });
  }

  rotate(currentTokenId: string, replacement: NewRefreshToken, at: Date): Promise<boolean> {
    return this.prisma.$transaction(async (transaction) => {
      // Conditional update: only one concurrent refresh can flip revokedAt from null.
      const { count } = await transaction.refreshToken.updateMany({
        where: { id: currentTokenId, userId: replacement.userId, revokedAt: null },
        data: { revokedAt: at, revokedReason: "ROTATED" },
      });
      if (count === 0) return false;
      await transaction.refreshToken.create({ data: replacement, select: { id: true } });
      return true;
    });
  }

  async revokeFamily(
    userId: string,
    familyId: string,
    reason: RefreshTokenRevokedReason,
    at: Date,
  ): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: at, revokedReason: reason },
    });
  }

  async revokeAllForUser(
    userId: string,
    reason: RefreshTokenRevokedReason,
    at: Date,
  ): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: at, revokedReason: reason },
    });
  }
}
