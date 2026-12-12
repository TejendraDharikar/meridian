import { z } from "zod";

const NODE_ENVIRONMENTS = ["development", "test", "production"] as const;
const LOG_LEVELS = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;
const DEFAULT_PORT = 4000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000;
const MAX_TCP_PORT = 65_535;
const MIN_TOKEN_SECRET_LENGTH = 32;
const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const DEFAULT_REFRESH_TOKEN_TTL_DAYS = 30;
// A sign-up or password reset takes three requests, so 20 leaves room for typos; codes still die
// after 5 wrong guesses and passwords are hashed slowly, so guessing stays impractical.
const DEFAULT_CREDENTIALS_RATE_LIMIT = 60;
const DEFAULT_ACCOUNT_RATE_LIMIT = 10;
const DEFAULT_REFRESH_RATE_LIMIT = 60;
// Mailpit, the local mail catcher from docker-compose.yml.
const DEFAULT_SMTP_HOST = "localhost";
const DEFAULT_SMTP_PORT = 1025;
const DEFAULT_EMAIL_FROM = "Meridian <no-reply@meridian.local>";

/** How email leaves the API: SMTP (Mailpit locally, a VPS later) or Brevo's HTTPS API (Render). */
export const EMAIL_TRANSPORTS = ["smtp", "brevo-api"] as const;

const booleanFromString = z.enum(["true", "false"]).transform((value) => value === "true");
/** The value shipped in .env.example. Starting with it would mean a publicly known key. */
export const EXAMPLE_SECRET_PLACEHOLDER = "replace-with-output-of-openssl-rand-base64-48";

/** A server-side key: long enough to resist guessing and never the documented placeholder. */
const secretSchema = z
  .string()
  .min(MIN_TOKEN_SECRET_LENGTH)
  .refine((secret) => secret !== EXAMPLE_SECRET_PLACEHOLDER, {
    error: "is still the .env.example placeholder; generate a real secret",
  });

function splitCommaSeparatedList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(NODE_ENVIRONMENTS).default("development"),
    PORT: z.coerce.number().int().min(1).max(MAX_TCP_PORT).default(DEFAULT_PORT),
    LOG_LEVEL: z.enum(LOG_LEVELS).default("info"),
    CORS_ALLOWED_ORIGINS: z
      .string()
      .transform(splitCommaSeparatedList)
      .pipe(z.array(z.url()).min(1)),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(DEFAULT_SHUTDOWN_TIMEOUT_MS),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /**
     * Use TLS to the database, verified against the system's trusted CAs. Required for any hosted
     * database (Neon); leave it off for local Docker.
     */
    DATABASE_TLS: booleanFromString.default(false),
    /** PEM certificate of a private database CA (such as Aiven's). Implies verified TLS. */
    DATABASE_CA_CERT: z.string().includes("BEGIN CERTIFICATE").optional(),
    /** HMAC key for access tokens. Generate with `openssl rand -base64 48`. */
    ACCESS_TOKEN_SECRET: secretSchema,
    ACCESS_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(DEFAULT_ACCESS_TOKEN_TTL_SECONDS),
    REFRESH_TOKEN_TTL_DAYS: z.coerce
      .number()
      .int()
      .positive()
      .default(DEFAULT_REFRESH_TOKEN_TTL_DAYS),
    /**
     * Which proxies to trust for the client IP (Express `trust proxy`). The Next.js app proxies API
     * calls from the same machine in development, so `loopback` is the default.
     */
    TRUST_PROXY: z.string().min(1).default("loopback"),
    /** Sign-in requests (login, sign-up, codes, password reset) per client IP per 15 minutes. */
    AUTH_CREDENTIALS_RATE_LIMIT: z.coerce
      .number()
      .int()
      .positive()
      .default(DEFAULT_CREDENTIALS_RATE_LIMIT),
    /** Sign-in requests per account (email or signed-in user) per 15 minutes, from any IP. */
    AUTH_ACCOUNT_RATE_LIMIT: z.coerce.number().int().positive().default(DEFAULT_ACCOUNT_RATE_LIMIT),
    /** Session refreshes per client IP per 15 minutes. */
    AUTH_REFRESH_RATE_LIMIT: z.coerce.number().int().positive().default(DEFAULT_REFRESH_RATE_LIMIT),
    /** HMAC key for emailed 6-digit codes. Separate from the token key so either can rotate alone. */
    CODE_HASH_SECRET: secretSchema,
    SMTP_HOST: z.string().min(1).default(DEFAULT_SMTP_HOST),
    SMTP_PORT: z.coerce.number().int().min(1).max(MAX_TCP_PORT).default(DEFAULT_SMTP_PORT),
    /** True for implicit TLS (usually port 465). STARTTLS on 587 is negotiated automatically. */
    SMTP_SECURE: booleanFromString.default(false),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASSWORD: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).default(DEFAULT_EMAIL_FROM),
    /**
     * Render's free plan blocks outgoing SMTP ports, so production sends through Brevo's HTTPS API
     * instead (ADR 0012).
     */
    EMAIL_TRANSPORT: z.enum(EMAIL_TRANSPORTS).default("smtp"),
    BREVO_API_KEY: z.string().min(1).optional(),
    /**
     * A public URL of the logo PNG. When set, emails link to it instead of embedding it, because
     * Brevo cannot send embedded images. Without it, SMTP emails embed the logo.
     */
    EMAIL_LOGO_URL: z.url({ protocol: /^https?$/ }).optional(),
    /**
     * Shared with the web app's proxy, which adds it to every /v1 request. Required in production
     * so nobody can call the API's public address directly (ADR 0012).
     */
    ORIGIN_SECRET: secretSchema.optional(),
  })
  // Settings that only make sense together, checked here so a bad deploy fails at startup.
  .superRefine((env, context) => {
    if (env.NODE_ENV === "production" && !env.ORIGIN_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["ORIGIN_SECRET"],
        message: "is required in production so the API only accepts requests from the web app",
      });
    }
    if (env.EMAIL_TRANSPORT !== "brevo-api") return;
    if (!env.BREVO_API_KEY) {
      context.addIssue({
        code: "custom",
        path: ["BREVO_API_KEY"],
        message: "is required when EMAIL_TRANSPORT is brevo-api",
      });
    }
    if (!env.EMAIL_LOGO_URL) {
      context.addIssue({
        code: "custom",
        path: ["EMAIL_LOGO_URL"],
        message: "is required when EMAIL_TRANSPORT is brevo-api, which cannot embed images",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
export type LogLevel = Env["LOG_LEVEL"];

/**
 * Validates raw environment variables and returns typed config.
 * Throws with a readable list of every problem so the app refuses to start on bad config.
 */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
