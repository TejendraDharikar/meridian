"use client";

import { useSyncExternalStore } from "react";
import {
  applyThemePreference,
  readThemePreference,
  saveThemePreference,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "./theme";

/** Fired in this tab when the preference changes; `storage` only fires in other tabs. */
const THEME_CHANGE_EVENT = "meridian-theme-change";

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The saved theme preference and a setter that saves and applies it at once. */
export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  // The server cannot read this browser's storage, so it renders the default.
  const preference = useSyncExternalStore(subscribe, readThemePreference, () => "system" as const);
  const setPreference = (next: ThemePreference) => {
    saveThemePreference(next);
    applyThemePreference(next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  };
  return [preference, setPreference];
}
