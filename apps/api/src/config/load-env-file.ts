const DEFAULT_ENV_FILE = ".env";

function isFileNotFound(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/**
 * Loads `.env` into process.env for CLI scripts (Prisma, seed).
 * A missing file is fine: CI and production set real environment variables instead.
 */
export function loadEnvFileIfPresent(path = DEFAULT_ENV_FILE): void {
  try {
    process.loadEnvFile(path);
  } catch (error) {
    if (!isFileNotFound(error)) throw error;
  }
}
