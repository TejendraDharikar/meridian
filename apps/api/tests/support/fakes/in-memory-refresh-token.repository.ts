import { randomUUID } from "node:crypto";
import type {
  NewRefreshToken,
  RefreshTokenRecord,
  RefreshTokenRepository,
  RefreshTokenRevokedReason,
} from "../../../src/repositories/refresh-token.repository.js";

type StoredToken = RefreshTokenRecord & { tokenHash: string };

export class InMemoryRefreshTokenRepository implements RefreshTokenRepository {
  readonly tokens: StoredToken[] = [];

  create(token: NewRefreshToken): Promise<void> {
    this.tokens.push({ id: randomUUID(), revokedAt: null, revokedReason: null, ...token });
    return Promise.resolve();
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return Promise.resolve(this.tokens.find((token) => token.tokenHash === tokenHash) ?? null);
  }

  async rotate(currentTokenId: string, replacement: NewRefreshToken, at: Date): Promise<boolean> {
    const current = this.tokens.find((token) => token.id === currentTokenId);
    if (!current || current.revokedAt) return false;
    current.revokedAt = at;
    current.revokedReason = "ROTATED";
    await this.create(replacement);
    return true;
  }

  revokeFamily(
    userId: string,
    familyId: string,
    reason: RefreshTokenRevokedReason,
    at: Date,
  ): Promise<void> {
    for (const token of this.tokens) {
      if (token.userId === userId && token.familyId === familyId && !token.revokedAt) {
        token.revokedAt = at;
        token.revokedReason = reason;
      }
    }
    return Promise.resolve();
  }

  revokeAllForUser(userId: string, reason: RefreshTokenRevokedReason, at: Date): Promise<void> {
    for (const token of this.tokens) {
      if (token.userId === userId && !token.revokedAt) {
        token.revokedAt = at;
        token.revokedReason = reason;
      }
    }
    return Promise.resolve();
  }

  activeTokensFor(userId: string): StoredToken[] {
    return this.tokens.filter((token) => token.userId === userId && !token.revokedAt);
  }
}
