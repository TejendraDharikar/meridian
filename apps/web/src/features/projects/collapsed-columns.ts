"use client";

import { useState } from "react";
import type { ProjectStatus } from "./types";

/** Done starts collapsed on phones once it holds more cards than this, so the page stays short. */
export const DONE_COLLAPSE_THRESHOLD = 3;
const STORAGE_KEY = "meridian.projects.collapsedColumns";

/** The columns someone opened (false) or closed (true) by hand; others follow the default. */
export type CollapseChoices = Partial<Record<ProjectStatus, boolean>>;

function isStatusKey(key: string): key is ProjectStatus {
  return key === "PENDING" || key === "ONGOING" || key === "DONE";
}

/** Reads saved choices; storage can be missing or blocked (private mode), so failures mean none. */
export function readCollapseChoices(): CollapseChoices {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (typeof parsed !== "object" || parsed === null) return {};
    const choices: CollapseChoices = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (isStatusKey(key) && typeof value === "boolean") choices[key] = value;
    }
    return choices;
  } catch {
    return {};
  }
}

function saveCollapseChoices(choices: CollapseChoices): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
  } catch {
    // A convenience only: without storage the choice lasts until the page is left.
  }
}

/** A column is collapsed if the person said so, else Done collapses once it gets long. */
export function isCollapsedByDefault(status: ProjectStatus, cardCount: number): boolean {
  return status === "DONE" && cardCount > DONE_COLLAPSE_THRESHOLD;
}

/** Which columns are collapsed on phones, remembered on this device. */
export function useCollapsedColumns() {
  const [choices, setChoices] = useState<CollapseChoices>(() =>
    typeof window === "undefined" ? {} : readCollapseChoices(),
  );

  return {
    isCollapsed: (status: ProjectStatus, cardCount: number) =>
      choices[status] ?? isCollapsedByDefault(status, cardCount),
    setCollapsed: (status: ProjectStatus, collapsed: boolean) => {
      const next = { ...choices, [status]: collapsed };
      setChoices(next);
      saveCollapseChoices(next);
    },
  };
}
