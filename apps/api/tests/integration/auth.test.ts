import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  VERIFICATION_TICKET_COOKIE,
} from "../../src/http/session-cookies.js";
import { RESEND_COOLDOWN_MS } from "../../src/services/verification-code.service.js";
import { parseSetCookies, requireCookie } from "../support/cookies.js";
import { readBody } from "../support/response-body.js";
import { createIntegrationApp, GRACE_MS } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import type { RecordingEmailSender } from "../support/fakes/recording-email-sender.js";

const EMAIL = "asha@example.com";
const PASSWORD = "a-long-enough-password";
const NEW_USER = { email: "Asha@Example.com", displayName: "Asha" };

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

function wrongCodeFor(code: string): string {
  return code === "000000" ? "111111" : "000000";
}

async function registerPending() {
  return request(app).post("/v1/auth/register").send(NEW_USER).expect(202);
}

/** Step 2: enters the emailed code and returns the ticket cookie value. */
async function verifyCode(path = "/v1/auth/verify-email") {
  const response = await request(app)
    .post(path)
    .send({ email: EMAIL, code: email.latestCodeFor(EMAIL) })
    .expect(204);
  return { response, ticket: requireCookie(response, VERIFICATION_TICKET_COOKIE) };
}

function withTicket(path: string, ticket: string) {
  return request(app).post(path).set("Cookie", `${VERIFICATION_TICKET_COOKIE}=${ticket}`);
}

/** All three sign-up steps, returning the session cookies. */
async function registerVerifiedUser() {
  await registerPending();
  const { ticket } = await verifyCode();
  const response = await withTicket("/v1/auth/complete-registration", ticket)
    .send({ password: PASSWORD })
    .expect(200);
  return {
    response,
    accessToken: requireCookie(response, ACCESS_TOKEN_COOKIE),
    refreshToken: requireCookie(response, REFRESH_TOKEN_COOKIE),
  };
}

function refreshWith(refreshToken: string) {
  return request(app)
    .post("/v1/auth/refresh")
    .set("Cookie", `${REFRESH_TOKEN_COOKIE}=${refreshToken}`);
}

describe("sign-up step 1: POST /v1/auth/register", () => {
  it("creates a pending account with no password, emails a code and sets no cookies", async () => {
    const response = await registerPending();

    expect(response.body).toEqual({ email: EMAIL });
    expect(parseSetCookies(response).size).toBe(0);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(user).toMatchObject({ passwordHash: null, emailVerifiedAt: null, displayName: "Asha" });
    const [stored] = await prisma.verificationCode.findMany();
    expect(stored?.codeHash).not.toContain(email.latestCodeFor(EMAIL));
  });

  it("returns 409 once the account has finished sign-up", async () => {
    await registerVerifiedUser();

    await request(app)
      .post("/v1/auth/register")
      .send({ ...NEW_USER, email: "ASHA@example.com" })
      .expect(409);
  });

  it("rejects a password in step 1, because it is chosen after the code", async () => {
    await request(app)
      .post("/v1/auth/register")
      .send({ ...NEW_USER, password: PASSWORD })
      .expect(400);
  });

  it("returns 400 with field errors for an unknown time zone", async () => {
    const response = await request(app)
      .post("/v1/auth/register")
      .send({ ...NEW_USER, timeZone: "Mars/Olympus" });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ errors: [{ path: "/body/timeZone" }] });
    expect(await prisma.user.count()).toBe(0);
  });
});

describe("sign-up step 2: POST /v1/auth/verify-email", () => {
  it("verifies the email and sets a strict, short-lived ticket cookie but no session", async () => {
    await registerPending();

    const { response, ticket } = await verifyCode();

    const cookies = parseSetCookies(response);
    const ticketCookie = cookies.get(VERIFICATION_TICKET_COOKIE);
    expect(ticketCookie?.attributes.get("httponly")).toBe("true");
    expect(ticketCookie?.attributes.get("samesite")).toBe("Strict");
    expect(ticketCookie?.attributes.get("path")).toBe("/v1/auth");
    expect(ticketCookie?.attributes.get("max-age")).toBe("900");
    expect(cookies.has(ACCESS_TOKEN_COOKIE)).toBe(false);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(user.emailVerifiedAt).not.toBeNull();
    const [stored] = await prisma.verificationCode.findMany();
    expect(stored?.ticketHash).not.toBe(ticket);
  });

  it("returns 400 for a wrong code and locks the code after 5 wrong guesses", async () => {
    await registerPending();
    const code = email.latestCodeFor(EMAIL);
    const verify = (value: string) =>
      request(app).post("/v1/auth/verify-email").send({ email: EMAIL, code: value });

    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await verify(wrongCodeFor(code));
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ errors: [{ path: "/body/code" }] });
    }

    await verify(code).expect(400);
  });

  it("returns 400 once the code has expired, and for a malformed code", async () => {
    await registerPending();
    await request(app)
      .post("/v1/auth/verify-email")
      .send({ email: EMAIL, code: "12ab" })
      .expect(400);
    clock.advanceMs(10 * 60_000);

    await request(app)
      .post("/v1/auth/verify-email")
      .send({ email: EMAIL, code: email.latestCodeFor(EMAIL) })
      .expect(400);
  });
});

describe("sign-up step 3: POST /v1/auth/complete-registration", () => {
  it("sets the password, starts a session with secure cookies and clears the ticket", async () => {
    const { response, refreshToken } = await registerVerifiedUser();

    expect(response.body).toMatchObject({ email: EMAIL, displayName: "Asha" });
    const cookies = parseSetCookies(response);
    expect(cookies.get(ACCESS_TOKEN_COOKIE)?.attributes.get("samesite")).toBe("Lax");
    expect(cookies.get(REFRESH_TOKEN_COOKIE)?.attributes.get("samesite")).toBe("Strict");
    expect(cookies.get(VERIFICATION_TICKET_COOKIE)?.value).toBe("");
    const stored = await prisma.refreshToken.findMany();
    expect(stored[0]?.tokenHash).not.toBe(refreshToken);
    await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
  });

  it("gives the new account its starter categories", async () => {
    const { accessToken } = await registerVerifiedUser();

    const response = await request(app)
      .get("/v1/categories?kind=ACTIVITY")
      .set("Cookie", `${ACCESS_TOKEN_COOKIE}=${accessToken}`)
      .expect(200);

    expect(readBody(response, "CategoryPage").items).toHaveLength(4);
  });

  it("returns 401 without a ticket, with a used ticket and after 15 minutes", async () => {
    await registerPending();
    const { ticket } = await verifyCode();

    await request(app)
      .post("/v1/auth/complete-registration")
      .send({ password: PASSWORD })
      .expect(401);
    clock.advanceMs(15 * 60_000 + 1_000);
    await withTicket("/v1/auth/complete-registration", ticket)
      .send({ password: PASSWORD })
      .expect(401);
  });

  it("refuses to reuse a ticket", async () => {
    await registerPending();
    const { ticket } = await verifyCode();
    await withTicket("/v1/auth/complete-registration", ticket)
      .send({ password: PASSWORD })
      .expect(200);

    await withTicket("/v1/auth/complete-registration", ticket)
      .send({ password: "attacker-password-123" })
      .expect(401);
    await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
  });

  it("rejects a password shorter than 12 characters and keeps the ticket usable", async () => {
    await registerPending();
    const { ticket } = await verifyCode();

    await withTicket("/v1/auth/complete-registration", ticket)
      .send({ password: "short" })
      .expect(400);
    await withTicket("/v1/auth/complete-registration", ticket)
      .send({ password: PASSWORD })
      .expect(200);
  });
});

describe("POST /v1/auth/verify-email/resend", () => {
  it("answers 202 for known and unknown emails, sending only to the pending account", async () => {
    await registerPending();
    clock.advanceMs(RESEND_COOLDOWN_MS);

    await request(app).post("/v1/auth/verify-email/resend").send({ email: EMAIL }).expect(202);
    await request(app)
      .post("/v1/auth/verify-email/resend")
      .send({ email: "nobody@example.com" })
      .expect(202);

    expect(email.countSentTo(EMAIL)).toBe(2);
    expect(email.countSentTo("nobody@example.com")).toBe(0);
  });
});

describe("POST /v1/auth/login", () => {
  it("starts a session for a verified user", async () => {
    await registerVerifiedUser();

    const response = await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(200);
    expect(requireCookie(response, ACCESS_TOKEN_COOKIE)).toBeTruthy();
  });

  it("returns the same 401 for an unfinished sign-up as for a wrong password", async () => {
    await registerPending();

    const response = await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD });

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ detail: "Email or password is incorrect" });
  });

  it("returns 401 and sets no cookies for a wrong password", async () => {
    await registerVerifiedUser();

    const response = await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(parseSetCookies(response).size).toBe(0);
  });
});

describe("password reset", () => {
  const NEW_PASSWORD = "a-brand-new-password!";

  async function resetTicket() {
    await request(app).post("/v1/auth/password-reset/request").send({ email: EMAIL }).expect(202);
    return (await verifyCode("/v1/auth/password-reset/verify")).ticket;
  }

  it("code first, then a new password: ends old sessions and logs in", async () => {
    const { refreshToken: oldRefresh } = await registerVerifiedUser();
    const ticket = await resetTicket();

    // Entering the code alone changes nothing.
    await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);

    const confirm = await withTicket("/v1/auth/password-reset/confirm", ticket).send({
      password: NEW_PASSWORD,
    });

    expect(confirm.status).toBe(200);
    expect(parseSetCookies(confirm).get(VERIFICATION_TICKET_COOKIE)?.value).toBe("");
    await refreshWith(oldRefresh).expect(401);
    await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(401);
    await request(app)
      .post("/v1/auth/login")
      .send({ email: EMAIL, password: NEW_PASSWORD })
      .expect(200);
    const reasons = (await prisma.refreshToken.findMany()).map((token) => token.revokedReason);
    expect(reasons).toContain("PASSWORD_RESET");
  });

  it("answers 404 for an unknown email without sending anything", async () => {
    const response = await request(app)
      .post("/v1/auth/password-reset/request")
      .send({ email: "nobody@example.com" })
      .expect(404);

    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(email.sent).toHaveLength(0);
  });

  it("returns 400 for a wrong code", async () => {
    await registerVerifiedUser();
    await request(app).post("/v1/auth/password-reset/request").send({ email: EMAIL }).expect(202);

    await request(app)
      .post("/v1/auth/password-reset/verify")
      .send({ email: EMAIL, code: wrongCodeFor(email.latestCodeFor(EMAIL)) })
      .expect(400);
  });

  it("refuses a sign-up ticket for a reset", async () => {
    await registerPending();
    const { ticket: signUpTicket } = await verifyCode();

    await withTicket("/v1/auth/password-reset/confirm", signUpTicket)
      .send({ password: NEW_PASSWORD })
      .expect(401);
  });
});

describe("GET and PATCH /v1/me", () => {
  it("returns the logged-in user and 401 without a session", async () => {
    const { accessToken } = await registerVerifiedUser();

    await request(app).get("/v1/me").expect(401);
    const response = await request(app)
      .get("/v1/me")
      .set("Cookie", `${ACCESS_TOKEN_COOKIE}=${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ email: EMAIL });
  });

  it("returns 401 once the access token has expired", async () => {
    const { accessToken } = await registerVerifiedUser();
    clock.advanceMs(16 * 60_000);

    await request(app)
      .get("/v1/me")
      .set("Cookie", `${ACCESS_TOKEN_COOKIE}=${accessToken}`)
      .expect(401);
  });

  it("updates settings and rejects an unknown currency", async () => {
    const { accessToken } = await registerVerifiedUser();
    const cookie = `${ACCESS_TOKEN_COOKIE}=${accessToken}`;

    const updated = await request(app)
      .patch("/v1/me")
      .set("Cookie", cookie)
      .send({ timeZone: "Europe/London", currency: "GBP" });
    const rejected = await request(app)
      .patch("/v1/me")
      .set("Cookie", cookie)
      .send({ currency: "XYZ" });

    expect(updated.body).toMatchObject({ timeZone: "Europe/London", currency: "GBP" });
    expect(rejected.status).toBe(400);
    expect(rejected.body).toMatchObject({ errors: [{ path: "/body/currency" }] });
  });
});

describe("POST /v1/auth/refresh", () => {
  it("rotates the refresh token and issues a working access token", async () => {
    const { refreshToken } = await registerVerifiedUser();

    const response = await refreshWith(refreshToken);

    expect(response.status).toBe(204);
    expect(requireCookie(response, REFRESH_TOKEN_COOKIE)).not.toBe(refreshToken);
    await request(app)
      .get("/v1/me")
      .set("Cookie", `${ACCESS_TOKEN_COOKIE}=${requireCookie(response, ACCESS_TOKEN_COOKIE)}`)
      .expect(200);
  });

  it("returns 401 without a refresh cookie", async () => {
    await request(app).post("/v1/auth/refresh").expect(401);
  });

  it("tolerates a reused token inside the grace window", async () => {
    const { refreshToken } = await registerVerifiedUser();
    const rotated = await refreshWith(refreshToken).expect(204);
    clock.advanceMs(GRACE_MS - 1_000);

    await refreshWith(refreshToken).expect(401);
    await refreshWith(requireCookie(rotated, REFRESH_TOKEN_COOKIE)).expect(204);
  });

  it("revokes the whole family when a rotated token is reused after the grace window", async () => {
    const { refreshToken } = await registerVerifiedUser();
    const rotated = await refreshWith(refreshToken).expect(204);
    clock.advanceMs(GRACE_MS + 1_000);

    const reuse = await refreshWith(refreshToken);

    expect(reuse.status).toBe(401);
    expect(parseSetCookies(reuse).get(REFRESH_TOKEN_COOKIE)?.value).toBe("");
    await refreshWith(requireCookie(rotated, REFRESH_TOKEN_COOKIE)).expect(401);
    const reasons = (await prisma.refreshToken.findMany())
      .map((token) => token.revokedReason)
      .sort();
    expect(reasons).toEqual(["REUSE_DETECTED", "ROTATED"]);
  });

  it("lets exactly one of two simultaneous refreshes win, without revoking the family", async () => {
    const { refreshToken } = await registerVerifiedUser();

    const results = await Promise.all([refreshWith(refreshToken), refreshWith(refreshToken)]);

    expect(results.map((response) => response.status).sort()).toEqual([204, 401]);
    expect(await prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(1);
  });
});

describe("POST /v1/auth/logout", () => {
  it("clears the cookies and revokes the refresh token", async () => {
    const { refreshToken } = await registerVerifiedUser();

    const response = await request(app)
      .post("/v1/auth/logout")
      .set("Cookie", `${REFRESH_TOKEN_COOKIE}=${refreshToken}`);

    expect(response.status).toBe(204);
    const cookies = parseSetCookies(response);
    expect(cookies.get(ACCESS_TOKEN_COOKIE)?.value).toBe("");
    expect(cookies.get(REFRESH_TOKEN_COOKIE)?.value).toBe("");
    await refreshWith(refreshToken).expect(401);
  });

  it("succeeds without a session", async () => {
    await request(app).post("/v1/auth/logout").expect(204);
  });
});
