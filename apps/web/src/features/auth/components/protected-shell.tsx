"use client";

import { useIsRestoring } from "@tanstack/react-query";
import { Loading, SkeletonBar } from "@/components/ui/skeleton";
import type { ReactNode } from "react";
import { AppTabs } from "@/components/app-tabs";
import { BrandMark } from "@/components/brand-mark";
import { OfflineNotice } from "@/components/offline-notice";
import { WaitingSaves } from "@/features/offline/components/waiting-saves";
import { ReminderRunner } from "@/features/reminders/components/reminder-runner";
import { OfflineScreen } from "@/components/offline-screen";
import { LoadError } from "@/components/ui/load-error";
import { useIsOffline } from "@/lib/use-is-offline";
import { useCurrentUser } from "../api/use-current-user";
import { SettingsToggle } from "@/features/settings/components/settings-toggle";

/**
 * The app's frame: one column under a header, and from `lg` up a side menu beside the content.
 */
const FRAME_CLASSES =
  "mx-auto flex min-h-dvh max-w-3xl flex-col gap-6 px-4 pt-4 sm:py-6 lg:grid lg:max-w-[88rem] lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8 lg:px-6";

/**
 * Renders the signed-in app only once the API confirms the session.
 * An expired session is refreshed by the API client; if that fails, it redirects to login.
 */
const MAIN_CONTENT_ID = "main-content";

export function ProtectedShell({ children }: Readonly<{ children: ReactNode }>) {
  const currentUser = useCurrentUser();
  const isOffline = useIsOffline();
  const isRestoring = useIsRestoring();

  if (currentUser.isPending) {
    // Offline with no account saved on this device, there is nothing to show until it reconnects.
    if (isOffline && !isRestoring) return <OfflineScreen />;
    return (
      // The shape of the app (header, summary card, rows), so the page does not jump when it loads.
      <Loading label="Loading your account…" className={FRAME_CLASSES}>
        <div className="flex items-start justify-between">
          <SkeletonBar className="h-9 w-40 rounded-xl" />
          <SkeletonBar className="size-11 lg:hidden" />
        </div>
        <div className="flex flex-col gap-6">
          <SkeletonBar className="h-56 rounded-3xl" />
          <SkeletonBar className="h-16 rounded-2xl" />
          <SkeletonBar className="h-16 rounded-2xl" />
        </div>
      </Loading>
    );
  }

  if (currentUser.isError) {
    return (
      <div className="mx-auto max-w-md p-8">
        <LoadError onRetry={() => void currentUser.refetch()}>
          We could not load your account.
        </LoadError>
      </div>
    );
  }

  return (
    <div className={`${FRAME_CLASSES} pb-28`}>
      {/* First stop for keyboard users, so they can pass the header and tabs on every page. */}
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only rounded-full bg-ink px-5 py-3 font-semibold text-surface focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Skip to content
      </a>
      <div className="flex flex-col gap-6 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:rounded-3xl lg:bg-surface lg:p-4 lg:shadow-sm">
        <header className="flex items-center justify-between gap-4 lg:grid lg:grid-cols-[1fr_auto] lg:gap-y-1">
          <span className="flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight">
            <BrandMark className="size-9" />
            Meridian
          </span>
          <div className="flex min-w-0 items-center gap-2 lg:contents">
            <span className="hidden truncate text-sm sm:block lg:order-last lg:col-span-2 lg:px-1 lg:text-ink/75">
              {currentUser.data.displayName}
            </span>
            <SettingsToggle />
          </div>
        </header>
        <AppTabs />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <OfflineNotice />
        <WaitingSaves />
        <ReminderRunner user={currentUser.data} />
        {/*
         * tabIndex -1 lets the skip link move focus here, not only scroll. Screens keep a readable
         * width; one laid out for large monitors asks for more with `data-wide`.
         */}
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="mx-auto w-full max-w-3xl flex-1 focus:outline-none has-data-wide:max-w-6xl"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
