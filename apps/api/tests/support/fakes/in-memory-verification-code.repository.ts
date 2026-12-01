import { randomUUID } from "node:crypto";
import type {
  NewVerificationCode,
  RedeemedCodeRecord,
  VerificationCodePurpose,
  VerificationCodeRecord,
  VerificationCodeRepository,
} from "../../../src/repositories/verification-code.repository.js";

type StoredCode = VerificationCodeRecord & {
  userId: string;
  purpose: VerificationCodePurpose;
  verifiedAt: Date | null;
  ticketHash: string | null;
  consumedAt: Date | null;
};

export class InMemoryVerificationCodeRepository implements VerificationCodeRepository {
  readonly codes: StoredCode[] = [];

  findLatestPending(
    userId: string,
    purpose: VerificationCodePurpose,
  ): Promise<VerificationCodeRecord | null> {
    const matches = this.codes.filter(
      (code) =>
        code.userId === userId && code.purpose === purpose && !code.consumedAt && !code.verifiedAt,
    );
    return Promise.resolve(matches.at(-1) ?? null);
  }

  replace(code: NewVerificationCode, at: Date): Promise<void> {
    for (const existing of this.codes) {
      if (
        existing.userId === code.userId &&
        existing.purpose === code.purpose &&
        !existing.consumedAt
      ) {
        existing.consumedAt = at;
      }
    }
    this.codes.push({
      id: randomUUID(),
      failedAttempts: 0,
      verifiedAt: null,
      ticketHash: null,
      consumedAt: null,
      createdAt: at,
      ...code,
    });
    return Promise.resolve();
  }

  countIssuedSince(userId: string, purpose: VerificationCodePurpose, since: Date): Promise<number> {
    return Promise.resolve(
      this.codes.filter(
        (code) => code.userId === userId && code.purpose === purpose && code.createdAt >= since,
      ).length,
    );
  }

  recordFailedAttempt(userId: string, codeId: string): Promise<void> {
    const code = this.find(userId, codeId);
    if (code) code.failedAttempts += 1;
    return Promise.resolve();
  }

  markVerified(userId: string, codeId: string, ticketHash: string, at: Date): Promise<boolean> {
    const code = this.find(userId, codeId);
    if (!code || code.consumedAt || code.verifiedAt) return Promise.resolve(false);
    code.verifiedAt = at;
    code.ticketHash = ticketHash;
    return Promise.resolve(true);
  }

  findByTicketHash(ticketHash: string): Promise<RedeemedCodeRecord | null> {
    return Promise.resolve(this.codes.find((code) => code.ticketHash === ticketHash) ?? null);
  }

  consume(userId: string, codeId: string, at: Date): Promise<boolean> {
    const code = this.find(userId, codeId);
    if (!code || code.consumedAt) return Promise.resolve(false);
    code.consumedAt = at;
    return Promise.resolve(true);
  }

  private find(userId: string, codeId: string): StoredCode | undefined {
    return this.codes.find((code) => code.id === codeId && code.userId === userId);
  }
}
