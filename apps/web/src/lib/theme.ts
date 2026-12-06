/**
 * The colour theme. The preference lives in this browser only (ADR 0011); the resolved theme is
 * set as `data-theme` on <html>, which swaps the colour tokens in globals.css.
 */
export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

/**
 * Each theme's page background, for browser surfaces outside the page (the installed app's status
 * bar and splash screen). A unit test checks they match `--color-background` in globals.css.
 */
export const THEME_BACKGROUND_COLORS: Record<Theme, string> = {
  light: "#edf1f4",
  dark: "#091017",
};

export const THEME_STORAGE_KEY = "meridian-theme";
export const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
const DEFAULT_PREFERENCE: ThemePreference = "system";

export function isThemePreference(value: unknown): value is ThemePreference {
  return THEME_PREFERENCES.some((preference) => preference === value);
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): Theme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

/** The saved preference, or "system" when none is saved or storage is blocked. */
export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : DEFAULT_PREFERENCE;
  } catch {
    return DEFAULT_PREFERENCE;
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage blocked (private mode): the choice still applies until the page reloads.
  }
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_SCHEME_QUERY).matches;
}

/** Sets `data-theme` on <html> from a preference and the system setting. */
export function applyThemePreference(preference: ThemePreference): void {
  document.documentElement.dataset.theme = resolveTheme(preference, systemPrefersDark());
}

/**
 * Runs in <head> before the first paint, so a dark page never flashes light. It must stay
 * self-contained: it runs before any bundle loads.
 */
export const THEME_BOOT_SCRIPT = `(function () {
  var preference = "system";
  try { preference = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}) || "system"; } catch (e) {}
  var systemDark = window.matchMedia && window.matchMedia(${JSON.stringify(DARK_SCHEME_QUERY)}).matches;
  var dark = preference === "dark" || (preference !== "light" && systemDark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
})();`;
