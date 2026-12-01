import { createHash } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { PrismaRefreshTokenRepository } from "../../src/repositories/refresh-token.repository.js";
import { PrismaVerificationCodeRepository } from "../../src/repositories/verification-code.repository.js";

// Enough simultaneous writers to reliably hit lock contention between different users.
const CONCURRENT_USERS = 12;

let prisma: PrismaClient;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
});

/** A distinct 64-character token hash per label. */
function fakeTokenHash(label: string): string {
  return createHash("sha256").update(label).digest("hex");
}

async function createUsers(count: number): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 0; index < count; index++) {
    const user = await prisma.user.create({
      data: { email: `concurrent-${index}@meridian.test`, displayName: `User ${index}` },
    });
    ids.push(user.id);
  }
  return ids;
}

describe("writes from many users at the same moment", () => {
  it("store verification codes for different users without deadlocking", async () => {
    const codes = new PrismaVerificationCodeRepository(prisma);
    const userIds = await createUsers(CONCURRENT_USERS);
    const now = new Date();

    const results = await Promise.allSettled(
      userIds.map((userId) =>
        codes.replace(
          {
            userId,
            purpose: "EMAIL_VERIFICATION",
            codeHash: "a".repeat(64),
            expiresAt: new Date(now.getTime() + 600_000),
          },
          now,
        ),
      ),
    );

    expect(results.filter((result) => result.status === "rejected")).toEqual([]);
    expect(await prisma.verificationCode.count()).toBe(CONCURRENT_USERS);
  });

  it("rotate refresh tokens for different users without deadlocking", async () => {
    const tokens = new PrismaRefreshTokenRepository(prisma);
    const userIds = await createUsers(CONCURRENT_USERS);
    const expiresAt = new Date(Date.now() + 86_400_000);
    const current = await Promise.all(
      userIds.map(async (userId, index) => {
        await tokens.create({
          userId,
          tokenHash: fakeTokenHash(`old-${index}`),
          familyId: userId,
          expiresAt,
        });
        const stored = await tokens.findByHash(fakeTokenHash(`old-${index}`));
        if (!stored) throw new Error("token not stored");
        return stored;
      }),
    );

    const results = await Promise.allSettled(
      current.map((token, index) =>
        tokens.rotate(
          token.id,
          {
            userId: token.userId,
            tokenHash: fakeTokenHash(`new-${index}`),
            familyId: token.familyId,
            expiresAt,
          },
          new Date(),
        ),
      ),
    );

    expect(results.filter((result) => result.status === "rejected")).toEqual([]);
    expect(results.every((result) => result.status === "fulfilled" && result.value)).toBe(true);
  });
});
