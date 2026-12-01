import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { server } from "@tests/support/msw-server";
import { pathnameMock, routerMock } from "@tests/support/next-navigation-mock";

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  usePathname: () => pathnameMock.current,
}));

/**
 * findBy and waitFor give up after 1s by default. `pnpm check` runs lint, type-check and both test
 * suites at once, and a busy CPU pushed normal renders past that, failing tests at random. A real
 * failure still fails, only a little later.
 */
const ASYNC_UTIL_TIMEOUT_MS = 3_000;
configure({ asyncUtilTimeout: ASYNC_UTIL_TIMEOUT_MS });

// Fail loudly on any request a test did not expect.
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(() => {
  cleanup();
  server.resetHandlers();
  pathnameMock.current = "/";
  vi.clearAllMocks();
});

afterAll(() => {
  server.close();
});
