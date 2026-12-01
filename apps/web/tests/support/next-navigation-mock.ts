import { vi } from "vitest";

/** Shared router spy; vitest.setup.ts points `next/navigation` at it. */
export const routerMock = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

/** Current path for `usePathname`; tests set it, and setup.ts resets it to "/" after each test. */
export const pathnameMock = { current: "/" };
