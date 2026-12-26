"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { SettingsIcon } from "@/components/icons";
import { HOME_PATH } from "@/features/auth/routes";
import { SETTINGS_PATH } from "../routes";

const TOGGLE_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-4 lg:px-0";

function ToggleContent() {
  return (
    <>
      <SettingsIcon className="size-6" />
      {/* Icon only on phones and in the narrow side menu; the word joins it in between. */}
      <span className="hidden text-sm font-semibold sm:inline lg:hidden">Settings</span>
    </>
  );
}

/**
 * The gear in the header works like a switch: it opens Settings, and pressed again it closes
 * Settings and returns to the exact screen it was opened from (including ?date= or ?month=).
 * Opened from a link or bookmark, closing goes to Today.
 */
export function SettingsToggle() {
  const pathname = usePathname();
  const router = useRouter();
  // The header stays mounted across screens, so this survives the trip to Settings and back.
  const returnPath = useRef<string>(HOME_PATH);

  if (pathname === SETTINGS_PATH) {
    return (
      <button
        type="button"
        aria-label="Close settings"
        onClick={() => {
          router.push(returnPath.current);
        }}
        className={`${TOGGLE_CLASSES} bg-ink text-surface hover:bg-ink/85`}
      >
        <ToggleContent />
      </button>
    );
  }

  return (
    <Link
      href={SETTINGS_PATH}
      aria-label="Settings"
      onClick={() => {
        returnPath.current = `${window.location.pathname}${window.location.search}`;
      }}
      className={`${TOGGLE_CLASSES} text-ink hover:bg-ink/5`}
    >
      <ToggleContent />
    </Link>
  );
}
