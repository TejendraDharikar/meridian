import { defineConfig } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import { createBaseConfig } from "./base.mjs";

/** ESLint config for the Next.js app: shared TypeScript rules plus Next's core-web-vitals rules. */
export function createNextConfig(tsconfigRootDir) {
  return defineConfig(nextCoreWebVitals, createBaseConfig(tsconfigRootDir));
}
