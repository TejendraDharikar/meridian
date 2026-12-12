import { z } from "zod";

const configSchema = z.object({
  /** The website the app talks to; its /v1 proxy adds the API's origin secret (ADR 0026). */
  EXPO_PUBLIC_WEB_URL: z.url({ protocol: /^https?$/, error: "must be the website's http(s) URL" }),
});

export type ConfigInput = Partial<Record<keyof z.input<typeof configSchema>, string>>;

export interface AppConfig {
  /** Without a trailing slash, so paths such as `/v1/me` can be appended. */
  webUrl: string;
}

/** Checks the app's settings, naming each bad one, so a wrong build fails at start-up. */
export function readConfig(input: ConfigInput): AppConfig {
  const parsed = configSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(`Invalid app config: ${z.prettifyError(parsed.error)}`);
  }
  return { webUrl: parsed.data.EXPO_PUBLIC_WEB_URL.replace(/\/+$/, "") };
}

// Expo copies EXPO_PUBLIC_* values into the bundle only where they are read by their full name.
export const appConfig = readConfig({ EXPO_PUBLIC_WEB_URL: process.env.EXPO_PUBLIC_WEB_URL });
