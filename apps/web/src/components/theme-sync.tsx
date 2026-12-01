"use client";

import { useEffect } from "react";
import {
  applyThemePreference,
  DARK_SCHEME_QUERY,
  readThemePreference,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

/**
 * Keeps the page's theme current after the first paint: follows the system setting while the
 * preference is "system", and picks up a choice made in another tab.
 */
export function ThemeSync() {
  useEffect(() => {
    const reapply = () => {
      applyThemePreference(readThemePreference());
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) reapply();
    };
    const query =
      typeof window.matchMedia === "function" ? window.matchMedia(DARK_SCHEME_QUERY) : null;
    query?.addEventListener("change", reapply);
    window.addEventListener("storage", onStorage);
    return () => {
      query?.removeEventListener("change", reapply);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return null;
}
