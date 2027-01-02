import type { MetadataRoute } from "next";
import { parseServerEnv } from "@/config/server-env";
import { LOGIN_PATH, REGISTER_PATH } from "@/features/auth/routes";
import { DELETE_ACCOUNT_PATH, PRIVACY_PATH } from "@/features/legal/routes";

const PUBLIC_PATHS = ["/", REGISTER_PATH, LOGIN_PATH, PRIVACY_PATH, DELETE_ACCOUNT_PATH] as const;

/** The pages for search engines. Empty without a public address (SITE_URL), as in robots.ts. */
export default function sitemap(): MetadataRoute.Sitemap {
  const { SITE_URL } = parseServerEnv(process.env);
  if (!SITE_URL) return [];
  return PUBLIC_PATHS.map((path) => ({ url: new URL(path, SITE_URL).href }));
}
