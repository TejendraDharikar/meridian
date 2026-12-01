import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

/**
 * Shared ESLint flat config for every TypeScript package.
 * Uses the type-checked strict rule sets, so each package must pass its own directory
 * as `tsconfigRootDir` (usually `import.meta.dirname`).
 */
export function createBaseConfig(tsconfigRootDir) {
  return defineConfig(
    {
      ignores: [
        "dist/**",
        ".next/**",
        ".next-e2e/**",
        "coverage/**",
        "next-env.d.ts",
        "**/generated/**",
        "playwright-report/**",
        "test-results/**",
      ],
    },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
      },
      rules: {
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      },
    },
    {
      // Plain JS config files are not part of any tsconfig, so skip type-aware rules for them.
      files: ["**/*.{js,mjs,cjs}"],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },
    prettier,
  );
}
