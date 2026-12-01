"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { MetricsIcon, MoneyIcon, PlansIcon, ProjectsIcon, TodayIcon } from "./icons";

interface AppTab {
  href: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}

const TABS: readonly AppTab[] = [
  { href: "/today", label: "Today", Icon: TodayIcon },
  { href: "/money", label: "Money", Icon: MoneyIcon },
  { href: "/plans", label: "Plans", Icon: PlansIcon },
  { href: "/projects", label: "Projects", Icon: ProjectsIcon },
  { href: "/metrics", label: "Metrics", Icon: MetricsIcon },
];

/**
 * Navigation between the main screens. One element styled two ways, so screen readers meet it
 * once: a bar fixed to the bottom on phones (all five tabs visible, in thumb reach) and pills
 * under the header from the `sm` breakpoint up. The current screen is marked for screen readers.
 */
export function AppTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] sm:static sm:border-0 sm:bg-transparent sm:pb-0 sm:shadow-none"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 sm:flex sm:max-w-none sm:gap-1 sm:rounded-full sm:bg-surface sm:p-1 sm:shadow-sm">
        {TABS.map(({ href, label, Icon }) => {
          const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent sm:min-h-11 sm:flex-none sm:flex-row sm:rounded-full sm:px-5 sm:text-base sm:focus-visible:outline-offset-2 ${
                  isCurrent
                    ? "text-accent-strong sm:bg-ink sm:text-surface"
                    : "text-ink/70 hover:text-ink sm:text-ink sm:hover:bg-ink/5"
                }`}
              >
                <Icon className="size-6 sm:hidden" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
