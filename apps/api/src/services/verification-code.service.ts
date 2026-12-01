import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Clock } from "../lib/clock.js";
import type {
  VerificationCodePurpose,
  VerificationCodeRepository,
} from "../repositories/verification-code.repository.js";

const CODE_DIGITS = 6;
const CODE_SPACE = 10 ** CODE_DIGITS;
export const CODE_TTL_MINUTES = 10;
const CODE_TTL_MS = CODE_TTL_MINUTES * 60_000;
/** Wrong guesses allowed per code; 5 in a million keeps guessing hopeless. */
export const MAX_FAILED_ATTEMPTS = 5;
/** A new code at most once a minute, so nobody can flood an inbox. */
export const RESEND_COOLDOWN_MS = 60_000;
/** Codes per user, per purpose, per day. Caps total guesses an attacker gets across many IPs. */
export const MAX_CODES_PER_DAY = 10;
/** How long after entering the right code the user has to choose a password. */
export const TICKET_TTL_MS = 15 * 60_000;
const TICKET_BYTES = 32;
const MS_PER_DAY = 86_400_000;

export interface VerificationCodeServiceDependencies {
  codes: VerificationCodeRepository;
  clock: Clock;
  /** HMAC key, so a leaked database does not reveal codes (6 digits are trivial to brute-force). */
  secret: string;
}

/**
 * Emailed 6-digit codes for sign-up and password reset. A correct code is exchanged for a
 * single-use ticket, which the next step (choosing a password) spends.
 */
export class VerificationCodeService {
  constructor(private readonly deps: VerificationCodeServiceDependencies) {}

  /**
   * Creates a new code and retires any older one. Returns null (sends nothing) when the previous
   * code is under a minute old or today's limit is reached; callers still answer as if it was sent.
   */
  async issue(
    userId: string,
    purpose: VerificationCodePurpose,
    binding?: string,
  ): Promise<string | null> {
    const now = this.deps.clock.now();
    if (await this.isThrottled(userId, purpose, now)) return null;

    const code = String(randomInt(0, CODE_SPACE)).padStart(CODE_DIGITS, "0");
    await this.deps.codes.replace(
      {
        userId,
        purpose,
        codeHash: this.hashCode(userId, purpose, code, binding),
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      },
      now,
    );
    return code;
  }

  /**
   * Checks a code. If it is right, fresh and not yet entered, returns a single-use ticket for the
   * next step; otherwise returns null and counts a wrong guess.
   */
  async redeem(
    userId: string,
    purpose: VerificationCodePurpose,
    code: string,
    binding?: string,
  ): Promise<string | null> {
    const now = this.deps.clock.now();
    const latest = await this.deps.codes.findLatestPending(userId, purpose);
    if (!latest || latest.expiresAt <= now || latest.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      return null;
    }
    if (!this.matches(latest.codeHash, this.hashCode(userId, purpose, code, binding))) {
      await this.deps.codes.recordFailedAttempt(userId, latest.id);
      return null;
    }
    const ticket = randomBytes(TICKET_BYTES).toString("base64url");
    const marked = await this.deps.codes.markVerified(
      userId,
      latest.id,
      this.hashTicket(ticket),
      now,
    );
    return marked ? ticket : null;
  }

  /**
   * Spends a ticket. Returns the user it belongs to, or null if it is unknown, for another
   * purpose, older than 15 minutes or already spent.
   */
  async spendTicket(purpose: VerificationCodePurpose, ticket: string): Promise<string | null> {
    const now = this.deps.clock.now();
    const redeemed = await this.deps.codes.findByTicketHash(this.hashTicket(ticket));
    if (
      !redeemed?.verifiedAt ||
      redeemed.purpose !== purpose ||
      redeemed.consumedAt ||
      now.getTime() - redeemed.verifiedAt.getTime() > TICKET_TTL_MS
    ) {
      return null;
    }
    const spent = await this.deps.codes.consume(redeemed.userId, redeemed.id, now);
    return spent ? redeemed.userId : null;
  }

  private async isThrottled(
    userId: string,
    purpose: VerificationCodePurpose,
    now: Date,
  ): Promise<boolean> {
    const latest = await this.deps.codes.findLatestPending(userId, purpose);
    if (latest && now.getTime() - latest.createdAt.getTime() < RESEND_COOLDOWN_MS) return true;
    const issuedToday = await this.deps.codes.countIssuedSince(
      userId,
      purpose,
      new Date(now.getTime() - MS_PER_DAY),
    );
    return issuedToday >= MAX_CODES_PER_DAY;
  }

  /**
   * Binds the code to its user and purpose, so a code for one cannot be replayed for another. An
   * optional binding ties it to one more value too: an email-change code only works for the new
   * address it was sent to, without storing that address.
   */
  private hashCode(
    userId: string,
    purpose: VerificationCodePurpose,
    code: string,
    binding?: string,
  ): string {
    const input =
      binding === undefined
        ? `${userId}:${purpose}:${code}`
        : `${userId}:${purpose}:${binding}:${code}`;
    return createHmac("sha256", this.deps.secret).update(input).digest("hex");
  }

  /** The ticket is 256 random bits, so a plain SHA-256 is enough (unlike the 6-digit code). */
  private hashTicket(ticket: string): string {
    return createHash("sha256").update(ticket).digest("hex");
  }

  private matches(storedHex: string, candidateHex: string): boolean {
    const stored = Buffer.from(storedHex, "hex");
    const candidate = Buffer.from(candidateHex, "hex");
    return stored.length === candidate.length && timingSafeEqual(stored, candidate);
  }
}
