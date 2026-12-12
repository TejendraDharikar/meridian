import type { AppServices } from "../../src/app.js";
import type { PrismaClient } from "../../src/db/prisma-client.js";
import { ACCESS_TOKEN_COOKIE } from "../../src/http/session-cookies.js";

export interface SignedInUser {
  userId: string;
  /** Value for a `Cookie` header that authenticates as this user. */
  cookie: string;
}

/**
 * A finished account with a valid access token, created directly in the database so feature tests
 * do not repeat the sign-up flow (the auth tests cover that).
 */
export async function createSignedInUser(
  prisma: PrismaClient,
  services: AppServices,
  email = "asha@example.com",
): Promise<SignedInUser> {
  const user = await prisma.user.create({
    data: {
      email,
      displayName: "Asha",
      passwordHash: "not-used-by-feature-tests",
      emailVerifiedAt: new Date(),
    },
  });
  const { token: accessToken } = await services.tokens.issueAccessToken(user.id);
  return { userId: user.id, cookie: `${ACCESS_TOKEN_COOKIE}=${accessToken}` };
}
