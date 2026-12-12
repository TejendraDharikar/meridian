import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { CLIENT_HEADER, MOBILE_CLIENT } from "../../src/http/client-session.js";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "../../src/http/session-cookies.js";
import { parseSetCookies, requireCookie } from "../support/cookies.js";
import { createIntegrationApp, GRACE_MS } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import type { RecordingEmailSender } from "../support/fakes/recording-email-sender.js";
import { readBody } from "../support/response-body.js";

// ADR 0026: the mobile app gets its session and tickets in the body and sends a bearer token.

const EMAIL = "asha@example.com";
const PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-brand-new-password!";
const ACCESS_TOKEN_TTL_MS = 900_000;

let prisma: PrismaClient;
let app: Express;
let clock: FakeClock;
let email: RecordingEmailSender;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  ({ app, clock, email } = createIntegrationApp(prisma));
});

/** A POST as the mobile app sends it. */
function mobilePost(path: string) {
  return request(app).post(path).set(CLIENT_HEADER, MOBILE_CLIENT);
}

function bearer(accessToken: string) {
  return `Bearer ${accessToken}`;
}

/** Sign-up steps 1 and 2 as the app: returns the ticket from the body. */
async function verifyNewAccount(): Promise<string> {
  await request(app).post("/v1/auth/register").send({ email: EMAIL, displayName: "Asha" });
  const verified = await mobilePost("/v1/auth/verify-email")
    .send({ email: EMAIL, code: email.latestCodeFor(EMAIL) })
    .expect(200);
  return readBody(verified, "TicketResponse").ticket;
}

/** All three sign-up steps as the app: returns its session. */
async function signUpOnPhone() {
  const ticket = await verifyNewAccount();
  const done = await mobilePost("/v1/auth/complete-registration")
    .send({ password: PASSWORD, ticket })
    .expect(200);
  const { session } = readBody(done, "SignedInUser");
  if (!session) throw new Error("Expected a session in the body");
  return session;
}

/** The website's sign-in for the same account, as cookies. */
async function logInOnWebsite() {
  const response = await request(app)
    .post("/v1/auth/login")
    .send({ email: EMAIL, password: PASSWORD })
    .expect(200);
  return {
    cookie: `${ACCESS_TOKEN_COOKIE}=${requireCookie(response, ACCESS_TOKEN_COOKIE)}`,
    refreshToken: requireCookie(response, REFRESH_TOKEN_COOKIE),
  };
}

function refreshOnPhone(refreshToken: string) {
  return mobilePost("/v1/auth/refresh").send({ refreshToken });
}

describe("sign-up and login from the app", () => {
  it("returns the ticket in the body and sets no cookie", async () => {
    await request(app).post("/v1/auth/register").send({ email: EMAIL, displayName: "Asha" });

    const verified = await mobilePost("/v1/auth/verify-email")
      .send({ email: EMAIL, code: email.latestCodeFor(EMAIL) })
      .expect(200);

    expect(readBody(verified, "TicketResponse").ticket).not.toBe("");
    expect(parseSetCookies(verified).size).toBe(0);
  });

  it("finishes sign-up with the ticket in the body and returns the session, not cookies", async () => {
    const ticket = await verifyNewAccount();

    const done = await mobilePost("/v1/auth/complete-registration")
      .send({ password: PASSWORD, ticket })
      .expect(200);

    const body = readBody(done, "SignedInUser");
    expect(body.email).toBe(EMAIL);
    expect(parseSetCookies(done).size).toBe(0);
    expect(new Date(body.session?.accessTokenExpiresAt ?? "").getTime()).toBeCloseTo(
      clock.now().getTime() + ACCESS_TOKEN_TTL_MS,
      -4,
    );
    expect(new Date(body.session?.refreshTokenExpiresAt ?? "") > clock.now()).toBe(true);
  });

  it("refuses the password step without a ticket in the body", async () => {
    await verifyNewAccount();

    await mobilePost("/v1/auth/complete-registration").send({ password: PASSWORD }).expect(401);
  });

  it("refuses a ticket that was already used", async () => {
    const ticket = await verifyNewAccount();
    await mobilePost("/v1/auth/complete-registration").send({ password: PASSWORD, ticket });

    await mobilePost("/v1/auth/complete-registration")
      .send({ password: PASSWORD, ticket })
      .expect(401);
  });

  it("logs in and the bearer token opens /v1/me", async () => {
    await signUpOnPhone();

    const login = await mobilePost("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    const session = readBody(login, "SignedInUser").session;

    expect(parseSetCookies(login).size).toBe(0);
    const me = await request(app)
      .get("/v1/me")
      .set("Authorization", bearer(session?.accessToken ?? ""))
      .expect(200);
    expect(readBody(me, "User").email).toBe(EMAIL);
  });

  it("rejects an unknown client name", async () => {
    await request(app)
      .post("/v1/auth/login")
      .set(CLIENT_HEADER, "desktop")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(400);
  });
});

describe("bearer tokens", () => {
  it("rejects an expired access token", async () => {
    const session = await signUpOnPhone();

    clock.advanceMs(ACCESS_TOKEN_TTL_MS + 1_000);

    await request(app).get("/v1/me").set("Authorization", bearer(session.accessToken)).expect(401);
  });

  it("rejects a forged token and an Authorization header in another shape", async () => {
    await request(app).get("/v1/me").set("Authorization", bearer("not.a.jwt")).expect(401);
    await request(app).get("/v1/me").set("Authorization", "Basic YXNoYTpwdw==").expect(401);
  });

  it("uses the bearer token over a valid cookie", async () => {
    await signUpOnPhone();
    const website = await logInOnWebsite();

    await request(app)
      .get("/v1/me")
      .set("Cookie", website.cookie)
      .set("Authorization", bearer("not.a.jwt"))
      .expect(401);
  });
});

describe("refresh from the app", () => {
  it("returns a rotated session in the body", async () => {
    const session = await signUpOnPhone();

    const refreshed = await refreshOnPhone(session.refreshToken).expect(200);

    const next = readBody(refreshed, "Session");
    expect(next.refreshToken).not.toBe(session.refreshToken);
    expect(parseSetCookies(refreshed).size).toBe(0);
    await request(app).get("/v1/me").set("Authorization", bearer(next.accessToken)).expect(200);
  });

  it("answers 401 without a refresh token in the body", async () => {
    await mobilePost("/v1/auth/refresh").expect(401);
  });

  it("revokes the whole family when a rotated token comes back after the grace window", async () => {
    const session = await signUpOnPhone();
    const next = readBody(await refreshOnPhone(session.refreshToken).expect(200), "Session");

    clock.advanceMs(GRACE_MS + 1_000);
    await refreshOnPhone(session.refreshToken).expect(401);

    await refreshOnPhone(next.refreshToken).expect(401);
  });
});

describe("ending sessions from the app", () => {
  it("logs out the phone but leaves the website signed in", async () => {
    const session = await signUpOnPhone();
    const website = await logInOnWebsite();

    const logout = await mobilePost("/v1/auth/logout")
      .send({ refreshToken: session.refreshToken })
      .expect(204);

    expect(parseSetCookies(logout).size).toBe(0);
    await refreshOnPhone(session.refreshToken).expect(401);
    await request(app)
      .post("/v1/auth/refresh")
      .set("Cookie", `${REFRESH_TOKEN_COOKIE}=${website.refreshToken}`)
      .expect(204);
  });

  it("changes the password, returns a new session and ends the old ones", async () => {
    const session = await signUpOnPhone();
    const website = await logInOnWebsite();

    const changed = await mobilePost("/v1/me/password")
      .set("Authorization", bearer(session.accessToken))
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
      .expect(200);

    const next = readBody(changed, "SignedInUser").session;
    expect(parseSetCookies(changed).size).toBe(0);
    await refreshOnPhone(next?.refreshToken ?? "").expect(200);
    await refreshOnPhone(session.refreshToken).expect(401);
    await request(app)
      .post("/v1/auth/refresh")
      .set("Cookie", `${REFRESH_TOKEN_COOKIE}=${website.refreshToken}`)
      .expect(401);
  });

  it("resets the password with the ticket in the body and ends the phone's old session", async () => {
    const session = await signUpOnPhone();
    await request(app).post("/v1/auth/password-reset/request").send({ email: EMAIL }).expect(202);
    const verified = await mobilePost("/v1/auth/password-reset/verify")
      .send({ email: EMAIL, code: email.latestCodeFor(EMAIL) })
      .expect(200);

    const confirmed = await mobilePost("/v1/auth/password-reset/confirm")
      .send({ password: NEW_PASSWORD, ticket: readBody(verified, "TicketResponse").ticket })
      .expect(200);

    expect(readBody(confirmed, "SignedInUser").session).toBeDefined();
    await refreshOnPhone(session.refreshToken).expect(401);
  });

  it("deletes the account with a bearer token and sets no cookies", async () => {
    const session = await signUpOnPhone();

    const deleted = await request(app)
      .delete("/v1/me")
      .set(CLIENT_HEADER, MOBILE_CLIENT)
      .set("Authorization", bearer(session.accessToken))
      .send({ password: PASSWORD })
      .expect(204);

    expect(parseSetCookies(deleted).size).toBe(0);
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("the website is unchanged", () => {
  it("never puts tokens in the body without the mobile header", async () => {
    await signUpOnPhone();

    const login = await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);

    expect(readBody(login, "SignedInUser").session).toBeUndefined();
    expect(parseSetCookies(login).has(ACCESS_TOKEN_COOKIE)).toBe(true);
  });
});
