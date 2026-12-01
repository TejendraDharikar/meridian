import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readThemePreference,
  resolveTheme,
  THEME_BOOT_SCRIPT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

function mockSystemDark(isDark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: isDark && query.includes("dark"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

/** Runs the boot script as the browser would, before any bundle loads. */
function runBootScript() {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the script is ours, built from constants
  Reflect.apply(new Function(THEME_BOOT_SCRIPT), undefined, []);
  return document.documentElement.dataset.theme;
}

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.theme;
});

describe("resolveTheme", () => {
  it("follows the system only when the preference is system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("readThemePreference", () => {
  it("reads a saved choice and falls back to system for junk or blocked storage", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readThemePreference()).toBe("dark");

    localStorage.setItem(THEME_STORAGE_KEY, "purple");
    expect(readThemePreference()).toBe("system");

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readThemePreference()).toBe("system");
  });
});

describe("THEME_BOOT_SCRIPT", () => {
  it("applies a saved choice over the system setting", () => {
    mockSystemDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(runBootScript()).toBe("light");
  });

  it("follows the system when nothing is saved", () => {
    mockSystemDark(true);
    expect(runBootScript()).toBe("dark");
    mockSystemDark(false);
    expect(runBootScript()).toBe("light");
  });

  it("still follows the system when storage is blocked", () => {
    mockSystemDark(true);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(runBootScript()).toBe("dark");
  });
});
