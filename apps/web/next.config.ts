import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import { parseServerEnv } from "./src/config/server-env";

const CONTRACT_HASH_LENGTH = 16;

const env = parseServerEnv(process.env);

/**
 * A fingerprint of the API contract. Data saved on a device carries it, so a contract change drops
 * data saved in the older shape (src/lib/saved-data.ts, ADR 0025).
 */
function apiContractHash(): string {
  const resolveFromApp = createRequire(path.join(process.cwd(), "package.json"));
  const contract = readFileSync(resolveFromApp.resolve("@meridian/contract/openapi.yaml"));
  return createHash("sha256").update(contract).digest("hex").slice(0, CONTRACT_HASH_LENGTH);
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  distDir: env.NEXT_DIST_DIR,
  // Inlined into the browser bundle at build time.
  env: { API_CONTRACT_HASH: apiContractHash() },
  // /v1/* is forwarded to the API by src/proxy.ts at request time, not by a build-time rewrite,
  // so the API address is a runtime setting and the shared origin secret can be added.
};

// Keeps esbuild out of the server bundle; the service worker route calls it at build time.
export default withSerwist(nextConfig);
