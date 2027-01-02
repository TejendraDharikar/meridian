import { z } from "zod";

const MIN_SECRET_LENGTH = 32;

const serverEnvSchema = z.object({
  /** Where the web server forwards `/v1/*` API calls. Never sent to the browser. */
  API_INTERNAL_URL: z.url().default("http://localhost:4000"),
  /**
   * Shared with the API, which accepts /v1 requests only when they carry it (ADR 0012). Unset in
   * development, where the API does not ask for it.
   */
  ORIGIN_SECRET: z.string().min(MIN_SECRET_LENGTH).optional(),
  /**
   * The site's public address, such as https://meridian.example.com. Read at build time for the
   * sitemap and shared links. Unset, search engines are asked to stay away (src/app/robots.ts).
   */
  SITE_URL: z.url().optional(),
  /**
   * Shown to everyone on the privacy and account deletion pages. Read at build time. Unset, they
   * name no contact, which Google Play does not accept (ADR 0047).
   */
  CONTACT_EMAIL: z.email().optional(),
  /** Lets end-to-end tests run a second Next.js server without sharing the `.next` folder. */
  NEXT_DIST_DIR: z.string().min(1).default(".next"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Validates the web server's environment. Throws if a value is invalid. */
export function parseServerEnv(source: NodeJS.ProcessEnv): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid web environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
