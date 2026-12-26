import type { MetadataRoute } from "next";
import { parseServerEnv } from "@/config/server-env";

/**
 * Private pages are not listed here on purpose: search engines must be able to open them to see
 * their "noindex" and leave them out. Without a public address (SITE_URL) nothing may be indexed,
 * so test deployments stay out of search results.
 */
export default function robots(): MetadataRoute.Robots {
  const { SITE_URL } = parseServerEnv(process.env);
  if (!SITE_URL) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/v1/" },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
