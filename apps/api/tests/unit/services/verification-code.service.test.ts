import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_CODES_PER_DAY,
  MAX_FAILED_ATTEMPTS,
  RESEND_COOLDOWN_MS,
  TICKET_TTL_MS,
  VerificationCodeService,
} from "../../../src/services/verification-code.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryVerificationCodeRepository } from "../../support/fakes/in-memory-verification-code.repository.js";

const USER = "user-1";
const SIGN_UP = "EMAIL_VERIFICATION";
const RESET = "PASSWORD_RESET";
const TEN_MINUTES_MS = 10 * 60_000;

let clock: FakeClock;
let repository: InMemoryVerificationCodeRepository;
let service: VerificationCodeService;

beforeEach(() => {
  clock = new FakeClock(new Date("2026-11-28T10:00:00Z"));
  repository = new InMemoryVerificationCodeRepository();
  service = new VerificationCodeService({ codes: repository, clock, secret: "s".repeat(32) });
});

async function issueCode(purpose: typeof SIGN_UP | typeof RESET = SIGN_UP) {
  const code = await service.issue(USER, purpose);
  if (!code) throw new Error("expected a code");
  return code;
}

function wrongCodeFor(code: string): string {
  return code === "000000" ? "111111" : "000000";
}

describe("issue", () => {
  it("issues a 6-digit code and stores only a keyed hash of it", async () => {
    const code = await issueCode();

    expect(code).toMatch(/^\d{6}$/);
    expect(repository.codes[0]?.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(repository.codes[0]?.codeHash).not.toContain(code);
  });

  it("refuses a new code within a minute of the last one", async () => {
    await issueCode();
    clock.advanceMs(RESEND_COOLDOWN_MS - 1);

    expect(await service.issue(USER, SIGN_UP)).toBeNull();
  });

  it("retires the old code when a new one is issued", async () => {
    const first = await issueCode();
    clock.advanceMs(RESEND_COOLDOWN_MS);
    const second = await issueCode();

    expect(await service.redeem(USER, SIGN_UP, first)).toBeNull();
    expect(await service.redeem(USER, SIGN_UP, second)).not.toBeNull();
  });

  it("stops issuing codes after the daily limit", async () => {
    for (let issued = 0; issued < MAX_CODES_PER_DAY; issued++) {
      await issueCode();
      clock.advanceMs(RESEND_COOLDOWN_MS);
    }

    expect(await service.issue(USER, SIGN_UP)).toBeNull();
    clock.advanceMs(24 * 60 * 60_000);
    expect(await service.issue(USER, SIGN_UP)).not.toBeNull();
  });
});

describe("redeem", () => {
  it("turns the right code into a ticket, once", async () => {
    const code = await issueCode();

    expect(await service.redeem(USER, SIGN_UP, code)).toMatch(/^[\w-]{43}$/);
    expect(await service.redeem(USER, SIGN_UP, code)).toBeNull();
  });

  it("rejects a code after 10 minutes", async () => {
    const code = await issueCode();
    clock.advanceMs(TEN_MINUTES_MS);

    expect(await service.redeem(USER, SIGN_UP, code)).toBeNull();
  });

  it("locks a code after 5 wrong guesses, even if the next guess is right", async () => {
    const code = await issueCode();
    for (let attempt = 0; attempt < MAX_FAILED_ATTEMPTS; attempt++) {
      expect(await service.redeem(USER, SIGN_UP, wrongCodeFor(code))).toBeNull();
    }

    expect(await service.redeem(USER, SIGN_UP, code)).toBeNull();
  });

  it("only accepts a code for the purpose and user it was issued for", async () => {
    const code = await issueCode(RESET);

    expect(await service.redeem(USER, SIGN_UP, code)).toBeNull();
    expect(await service.redeem("someone-else", RESET, code)).toBeNull();
    expect(await service.redeem(USER, RESET, code)).not.toBeNull();
  });
});

describe("spendTicket", () => {
  async function ticketFor(purpose: typeof SIGN_UP | typeof RESET = SIGN_UP) {
    const ticket = await service.redeem(USER, purpose, await issueCode(purpose));
    if (!ticket) throw new Error("expected a ticket");
    return ticket;
  }

  it("returns the user once, then refuses the same ticket", async () => {
    const ticket = await ticketFor();

    expect(await service.spendTicket(SIGN_UP, ticket)).toBe(USER);
    expect(await service.spendTicket(SIGN_UP, ticket)).toBeNull();
  });

  it("refuses a ticket after 15 minutes", async () => {
    const ticket = await ticketFor();
    clock.advanceMs(TICKET_TTL_MS + 1);

    expect(await service.spendTicket(SIGN_UP, ticket)).toBeNull();
  });

  it("refuses a sign-up ticket for a password reset", async () => {
    const ticket = await ticketFor(SIGN_UP);

    expect(await service.spendTicket(RESET, ticket)).toBeNull();
    expect(await service.spendTicket(SIGN_UP, ticket)).toBe(USER);
  });

  it("refuses an unknown ticket and a ticket whose code was replaced", async () => {
    const ticket = await ticketFor();
    clock.advanceMs(RESEND_COOLDOWN_MS);
    await issueCode(); // asking for a new code retires the verified one too

    expect(await service.spendTicket(SIGN_UP, "made-up-ticket")).toBeNull();
    expect(await service.spendTicket(SIGN_UP, ticket)).toBeNull();
  });
});
