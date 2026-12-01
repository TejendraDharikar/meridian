import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  VERIFICATION_TICKET_COOKIE,
} from "../../src/http/session-cookies.js";
import { parseSetCookies, requireCookie } from "../support/cookies.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import type { RecordingEmailSender } from "../support/fakes/recording-email-sender.js";

const EMAIL = "asha@example.com";
const NEW_EMAIL = "asha.new@example.com";
const PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-brand-new-password!";

let prisma: PrismaClient;
let app: Express;
let email: RecordingEmailSender;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  ({ app, email } = createIntegrationApp(prisma));
});

interface SignedUp {
  cookie: string;
  refreshToken: string;
}

/** The real three sign-up steps, so the account has a real password hash. */
async function signUp(address = EMAIL): Promise<SignedUp> {
  await request(app)
    .post("/v1/auth/register")
    .send({ email: address, displayName: "Asha" })
    .expect(202);
  const verified = await request(app)
    .post("/v1/auth/verify-email")
    .send({ email: address, code: email.latestCodeFor(address) })
    .expect(204);
  const ticket = requireCookie(verified, VERIFICATION_TICKET_COOKIE);
  const done = await request(app)
    .post("/v1/auth/complete-registration")
    .set("Cookie", `${VERIFICATION_TICKET_COOKIE}=${ticket}`)
    .send({ password: PASSWORD })
    .expect(200);
  return {
    cookie: `${ACCESS_TOKEN_COOKIE}=${requireCookie(done, ACCESS_TOKEN_COOKIE)}`,
    refreshToken: requireCookie(done, REFRESH_TOKEN_COOKIE),
  };
}

function login(address: string, password: string) {
  return request(app).post("/v1/auth/login").send({ email: address, password });
}

describe("POST /v1/me/password", () => {
  it("changes the password, replaces the session and logs out other devices", async () => {
    const { cookie, refreshToken } = await signUp();

    const response = await request(app)
      .post("/v1/me/password")
      .set("Cookie", cookie)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(200);

    expect(parseSetCookies(response).get(ACCESS_TOKEN_COOKIE)?.value).toBeTruthy();
    await request(app)
      .post("/v1/auth/refresh")
      .set("Cookie", `${REFRESH_TOKEN_COOKIE}=${refreshToken}`)
      .expect(401);
    await login(EMAIL, PASSWORD).expect(401);
    await login(EMAIL, NEW_PASSWORD).expect(200);
    expect(email.sent.at(-1)?.subject).toBe("Your Meridian password was changed");
  });

  it("answers 400 on currentPassword for a wrong password, 400 for a short new one, 401 when logged out", async () => {
    const { cookie } = await signUp();

    const wrong = await request(app)
      .post("/v1/me/password")
      .set("Cookie", cookie)
      .send({ currentPassword: "not-my-password", newPassword: NEW_PASSWORD })
      .expect(400);
    expect(wrong.body).toMatchObject({ errors: [{ path: "/body/currentPassword" }] });
    await request(app)
      .post("/v1/me/password")
      .set("Cookie", cookie)
      .send({ currentPassword: PASSWORD, newPassword: "short" })
      .expect(400);
    await request(app)
      .post("/v1/me/password")
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(401);
  });
});

describe("email change: POST /v1/me/email and /v1/me/email/verify", () => {
  it("sends a code to the new address, switches on the right code and notifies the old one", async () => {
    const { cookie } = await signUp();

    await request(app)
      .post("/v1/me/email")
      .set("Cookie", cookie)
      .send({ newEmail: NEW_EMAIL, currentPassword: PASSWORD })
      .expect(202, { email: NEW_EMAIL });
    const response = await request(app)
      .post("/v1/me/email/verify")
      .set("Cookie", cookie)
      .send({ newEmail: NEW_EMAIL, code: email.latestCodeFor(NEW_EMAIL) })
      .expect(200);

    expect(response.body).toMatchObject({ email: NEW_EMAIL });
    expect(email.sent.at(-1)).toMatchObject({
      to: EMAIL,
      subject: "Your Meridian email was changed",
    });
    await login(NEW_EMAIL, PASSWORD).expect(200);
    await login(EMAIL, PASSWORD).expect(401);
  });

  it("answers 409 for an address another account uses and 400 for a code meant for another address", async () => {
    const { cookie } = await signUp();
    await signUp("taken@example.com");

    await request(app)
      .post("/v1/me/email")
      .set("Cookie", cookie)
      .send({ newEmail: "taken@example.com", currentPassword: PASSWORD })
      .expect(409);
    await request(app)
      .post("/v1/me/email")
      .set("Cookie", cookie)
      .send({ newEmail: NEW_EMAIL, currentPassword: PASSWORD })
      .expect(202);
    await request(app)
      .post("/v1/me/email/verify")
      .set("Cookie", cookie)
      .send({ newEmail: "other@example.com", code: email.latestCodeFor(NEW_EMAIL) })
      .expect(400);
  });
});

describe("DELETE /v1/me", () => {
  it("deletes the account and everything in it, and clears the session cookies", async () => {
    const { cookie } = await signUp();
    await request(app)
      .post("/v1/activities")
      .set("Cookie", cookie)
      .send({ date: "2026-11-28", title: "Morning run", minutes: 30 })
      .expect(201);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });

    const response = await request(app)
      .delete("/v1/me")
      .set("Cookie", cookie)
      .send({ password: PASSWORD })
      .expect(204);

    expect(parseSetCookies(response).get(ACCESS_TOKEN_COOKIE)?.value).toBe("");
    await expect(prisma.user.findUnique({ where: { id: user.id } })).resolves.toBeNull();
    const leftovers = await Promise.all([
      prisma.activity.count({ where: { userId: user.id } }),
      prisma.category.count({ where: { userId: user.id } }),
      prisma.refreshToken.count({ where: { userId: user.id } }),
      prisma.verificationCode.count({ where: { userId: user.id } }),
    ]);
    expect(leftovers).toEqual([0, 0, 0, 0]);
    await login(EMAIL, PASSWORD).expect(401);
  });

  it("keeps the account on a wrong password", async () => {
    const { cookie } = await signUp();

    const response = await request(app)
      .delete("/v1/me")
      .set("Cookie", cookie)
      .send({ password: "not-my-password" })
      .expect(400);

    expect(response.body).toMatchObject({ errors: [{ path: "/body/password" }] });
    await login(EMAIL, PASSWORD).expect(200);
  });
});
