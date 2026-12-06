import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import { parseServerEnv } from "./src/config/server-env";

const env = parseServerEnv(process.env);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: env.NEXT_DIST_DIR,
  // /v1/* is forwarded to the API by src/proxy.ts at request time, not by a build-time rewrite,
  // so the API address is a runtime setting and the shared origin secret can be added.
};

// Keeps esbuild out of the server bundle; the service worker route calls it at build time.
export default withSerwist(nextConfig);
