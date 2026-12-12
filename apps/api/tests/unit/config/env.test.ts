import { describe, expect, it } from "vitest";
import { EXAMPLE_SECRET_PLACEHOLDER, parseEnv } from "../../../src/config/env.js";

const DATABASE_URL = "postgresql://user:secret@localhost:5432/meridian";
const ACCESS_TOKEN_SECRET = "a".repeat(32);
const CODE_HASH_SECRET = "c".repeat(32);
const VALID_ENV = {
  CORS_ALLOWED_ORIGINS: "http://localhost:3000",
  DATABASE_URL,
  ACCESS_TOKEN_SECRET,
  CODE_HASH_SECRET,
};

describe("parseEnv", () => {
  it("applies defaults when only required variables are set", () => {
    const env = parseEnv(VALID_ENV);

    expect(env).toEqual({
      NODE_ENV: "development",
      PORT: 4000,
      LOG_LEVEL: "info",
      CORS_ALLOWED_ORIGINS: ["http://localhost:3000"],
      SHUTDOWN_TIMEOUT_MS: 10_000,
      DATABASE_URL,
      ACCESS_TOKEN_SECRET,
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      TRUST_PROXY: "loopback",
      AUTH_CREDENTIALS_RATE_LIMIT: 60,
      AUTH_ACCOUNT_RATE_LIMIT: 10,
      AUTH_REFRESH_RATE_LIMIT: 60,
      CODE_HASH_SECRET,
      SMTP_HOST: "localhost",
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
      EMAIL_FROM: "Meridian <no-reply@meridian.local>",
      EMAIL_TRANSPORT: "smtp",
      DATABASE_TLS: false,
    });
  });

  it("requires a Brevo key and a logo URL for the Brevo transport", () => {
    expect(() => parseEnv({ ...VALID_ENV, EMAIL_TRANSPORT: "brevo-api" })).toThrow(
      /BREVO_API_KEY[\s\S]*EMAIL_LOGO_URL|EMAIL_LOGO_URL[\s\S]*BREVO_API_KEY/,
    );
    expect(
      parseEnv({
        ...VALID_ENV,
        EMAIL_TRANSPORT: "brevo-api",
        BREVO_API_KEY: "xkeysib-test",
        EMAIL_LOGO_URL: "https://meridian.example/brand/meridian-mark.png",
      }),
    ).toMatchObject({ EMAIL_TRANSPORT: "brevo-api" });
  });

  it("requires an origin secret in production, and a real one", () => {
    expect(() => parseEnv({ ...VALID_ENV, NODE_ENV: "production" })).toThrow(/ORIGIN_SECRET/);
    expect(() =>
      parseEnv({ ...VALID_ENV, NODE_ENV: "production", ORIGIN_SECRET: "too-short" }),
    ).toThrow(/ORIGIN_SECRET/);
    expect(
      parseEnv({ ...VALID_ENV, NODE_ENV: "production", ORIGIN_SECRET: "o".repeat(32) }),
    ).toMatchObject({ ORIGIN_SECRET: "o".repeat(32) });
  });

  it("rejects an unknown transport and a logo URL that is not http(s)", () => {
    expect(() => parseEnv({ ...VALID_ENV, EMAIL_TRANSPORT: "carrier-pigeon" })).toThrow(
      /EMAIL_TRANSPORT/,
    );
    expect(() => parseEnv({ ...VALID_ENV, EMAIL_LOGO_URL: "ftp://x.test/logo.png" })).toThrow(
      /EMAIL_LOGO_URL/,
    );
  });

  it("splits and trims the CORS allow-list", () => {
    const env = parseEnv({
      ...VALID_ENV,
      CORS_ALLOWED_ORIGINS: " http://a.test , https://b.test ,,",
    });

    expect(env.CORS_ALLOWED_ORIGINS).toEqual(["http://a.test", "https://b.test"]);
  });

  it("throws when CORS_ALLOWED_ORIGINS is missing", () => {
    expect(() => parseEnv({ DATABASE_URL, ACCESS_TOKEN_SECRET, CODE_HASH_SECRET })).toThrow(
      /CORS_ALLOWED_ORIGINS/,
    );
  });

  it("throws when CORS_ALLOWED_ORIGINS is empty", () => {
    expect(() => parseEnv({ ...VALID_ENV, CORS_ALLOWED_ORIGINS: " , " })).toThrow(
      /CORS_ALLOWED_ORIGINS/,
    );
  });

  it("throws when an origin is not a URL", () => {
    expect(() => parseEnv({ ...VALID_ENV, CORS_ALLOWED_ORIGINS: "not-a-url" })).toThrow(
      /CORS_ALLOWED_ORIGINS/,
    );
  });

  it("throws when PORT is out of range", () => {
    expect(() => parseEnv({ ...VALID_ENV, PORT: "70000" })).toThrow(/PORT/);
  });

  it("throws when LOG_LEVEL is unknown", () => {
    expect(() => parseEnv({ ...VALID_ENV, LOG_LEVEL: "loud" })).toThrow(/LOG_LEVEL/);
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() => parseEnv({ CORS_ALLOWED_ORIGINS: "http://localhost:3000" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("accepts both Postgres URL schemes but not another database's", () => {
    expect(
      parseEnv({ ...VALID_ENV, DATABASE_URL: "postgres://u:s@localhost/meridian" }),
    ).toBeTruthy();
    expect(() =>
      parseEnv({ ...VALID_ENV, DATABASE_URL: "mysql://user:secret@localhost/meridian" }),
    ).toThrow(/DATABASE_URL/);
  });

  it("accepts a CA certificate for TLS and rejects text that is not one", () => {
    const pem = "-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----";
    expect(parseEnv({ ...VALID_ENV, DATABASE_CA_CERT: pem }).DATABASE_CA_CERT).toBe(pem);
    expect(() => parseEnv({ ...VALID_ENV, DATABASE_CA_CERT: "not a cert" })).toThrow(
      /DATABASE_CA_CERT/,
    );
  });

  it("throws when ACCESS_TOKEN_SECRET is shorter than 32 characters", () => {
    expect(() => parseEnv({ ...VALID_ENV, ACCESS_TOKEN_SECRET: "too-short" })).toThrow(
      /ACCESS_TOKEN_SECRET/,
    );
  });

  it("throws when ACCESS_TOKEN_SECRET is still the .env.example placeholder", () => {
    expect(() =>
      parseEnv({ ...VALID_ENV, ACCESS_TOKEN_SECRET: EXAMPLE_SECRET_PLACEHOLDER }),
    ).toThrow(/placeholder/);
  });

  it("throws when CODE_HASH_SECRET is missing", () => {
    expect(() => parseEnv({ ...VALID_ENV, CODE_HASH_SECRET: undefined })).toThrow(
      /CODE_HASH_SECRET/,
    );
  });

  it("reads SMTP_SECURE only as true or false", () => {
    expect(parseEnv({ ...VALID_ENV, SMTP_SECURE: "true" }).SMTP_SECURE).toBe(true);
    expect(() => parseEnv({ ...VALID_ENV, SMTP_SECURE: "yes" })).toThrow(/SMTP_SECURE/);
  });

  it("throws when CODE_HASH_SECRET is still the .env.example placeholder", () => {
    expect(() => parseEnv({ ...VALID_ENV, CODE_HASH_SECRET: EXAMPLE_SECRET_PLACEHOLDER })).toThrow(
      /placeholder/,
    );
  });
});
