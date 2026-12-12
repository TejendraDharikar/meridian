import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import { createBaseConfig } from "./base.mjs";

/**
 * ESLint config for the Expo app: shared TypeScript rules plus the rules of hooks, which the web
 * app gets from Next's config.
 */
export function createReactNativeConfig(tsconfigRootDir) {
  return defineConfig(
    { ignores: [".expo/**", "android/**", "ios/**", "expo-env.d.ts"] },
    reactHooks.configs.flat.recommended,
    createBaseConfig(tsconfigRootDir),
  );
}
