import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { ConfigContext, ExpoConfig } from "expo/config";

// Enough to tell contract versions apart; the website uses the same length.
const CONTRACT_HASH_LENGTH = 16;

/** A hash of the API contract the app was built against (see src/lib/saved-data.ts). */
function apiContractHash(): string {
  const contract = readFileSync(
    createRequire(import.meta.url).resolve("@meridian/contract/openapi.yaml"),
  );
  return createHash("sha256").update(contract).digest("hex").slice(0, CONTRACT_HASH_LENGTH);
}

/** app.json, plus the contract hash, which data saved on the phone is versioned by. */
export default function appConfig({ config }: ConfigContext): ExpoConfig {
  return {
    ...config,
    name: config.name ?? "Meridian",
    slug: config.slug ?? "meridian",
    extra: { ...config.extra, apiContractHash: apiContractHash() },
  };
}
