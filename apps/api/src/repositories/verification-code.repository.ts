import type { PrismaClient } from "../db/prisma-client.js";
import { ROW_LOCKING_TRANSACTION } from "../db/transactions.js";
import type { VerificationCodePurpose } from "../generated/prisma/enums.js";

export type { VerificationCodePurpose };

export interface VerificationCodeRecord {
  id: string;
  codeHash: string;
  expiresAt: Date;
  failedAttempts: number;
  createdAt: Date;
}

/** A code that was entered correctly and exchanged for a ticket. */
export interface RedeemedCodeRecord {
  id: string;
  userId: string;
  purpose: VerificationCodePurpose;
  verifiedAt: Date | null;
  consumedAt: Date | null;
}

export interface NewVerificationCode {
  userId: string;
  purpose: VerificationCodePurpose;
  codeHash: string;
  expiresAt: Date;
}

export interface VerificationCodeRepository {
  /** The newest code of this purpose that has not been entered, used or replaced. */
  findLatestPending(
    userId: string,
    purpose: VerificationCodePurpose,
  ): Promise<VerificationCodeRecord | null>;
  /**
   * Stores a new code issued at `at` and retires every older unconsumed code of the same purpose,
   * atomically. `at` comes from the app clock, because cooldowns compare against that clock.
   */
  replace(code: NewVerificationCode, at: Date): Promise<void>;
  /** How many codes of this purpose were issued since a moment, to cap codes per day. */
  countIssuedSince(userId: string, purpose: VerificationCodePurpose, since: Date): Promise<number>;
  recordFailedAttempt(userId: string, codeId: string): Promise<void>;
  /** Records a correct entry and the hash of the ticket issued for it. False if already entered. */
  markVerified(userId: string, codeId: string, ticketHash: string, at: Date): Promise<boolean>;
  /** Looks a ticket up by its hash, before the user is known. */
  findByTicketHash(ticketHash: string): Promise<RedeemedCodeRecord | null>;
  /** Marks the code (and its ticket) used. Returns false if another request used it first. */
  consume(userId: string, codeId: string, at: Date): Promise<boolean>;
}

const PENDING_CODE_FIELDS = {
  id: true,
  codeHash: true,
  expiresAt: true,
  failedAttempts: true,
  createdAt: true,
} as const;

export class PrismaVerificationCodeRepository implements VerificationCodeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findLatestPending(
    userId: string,
    purpose: VerificationCodePurpose,
  ): Promise<VerificationCodeRecord | null> {
    return this.prisma.verificationCode.findFirst({
      where: { userId, purpose, consumedAt: null, verifiedAt: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: PENDING_CODE_FIELDS,
    });
  }

  async replace(code: NewVerificationCode, at: Date): Promise<void> {
    await this.prisma.$transaction(
      [
        this.prisma.verificationCode.updateMany({
          where: { userId: code.userId, purpose: code.purpose, consumedAt: null },
          data: { consumedAt: at },
        }),
        this.prisma.verificationCode.create({
          data: { ...code, createdAt: at },
          select: { id: true },
        }),
      ],
      ROW_LOCKING_TRANSACTION,
    );
  }

  countIssuedSince(userId: string, purpose: VerificationCodePurpose, since: Date): Promise<number> {
    return this.prisma.verificationCode.count({
      where: { userId, purpose, createdAt: { gte: since } },
    });
  }

  async recordFailedAttempt(userId: string, codeId: string): Promise<void> {
    await this.prisma.verificationCode.updateMany({
      where: { id: codeId, userId },
      data: { failedAttempts: { increment: 1 } },
    });
  }

  async markVerified(
    userId: string,
    codeId: string,
    ticketHash: string,
    at: Date,
  ): Promise<boolean> {
    const { count } = await this.prisma.verificationCode.updateMany({
      where: { id: codeId, userId, consumedAt: null, verifiedAt: null },
      data: { verifiedAt: at, ticketHash },
    });
    return count === 1;
  }

  findByTicketHash(ticketHash: string): Promise<RedeemedCodeRecord | null> {
    return this.prisma.verificationCode.findUnique({
      where: { ticketHash },
      select: { id: true, userId: true, purpose: true, verifiedAt: true, consumedAt: true },
    });
  }

  async consume(userId: string, codeId: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.verificationCode.updateMany({
      where: { id: codeId, userId, consumedAt: null },
      data: { consumedAt: at },
    });
    return count === 1;
  }
}
