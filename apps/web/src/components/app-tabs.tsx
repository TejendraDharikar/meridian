"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreIcon } from "./icons";
import { type AppScreen, isCurrentScreen, MAIN_SCREENS, MORE_PATH, MORE_SCREENS } from "./screens";

/** Which width a tab is for: phones have "More", wider screens list its screens instead. */
type TabVisibility = "always" | "phone" | "wide";
const VISIBILITY_CLASSES: Record<TabVisibility, string> = {
  always: "flex",
  phone: "flex sm:hidden",
  wide: "hidden sm:flex",
};

interface TabProps extends Pick<AppScreen, "href" | "label" | "Icon"> {
  isCurrent: boolean;
  visibility?: TabVisibility;
}

function Tab({ href, label, Icon, isCurrent, visibility = "always" }: TabProps) {
  return (
    <li className={VISIBILITY_CLASSES[visibility]}>
      <Link
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={`group flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent sm:min-h-11 sm:flex-none sm:flex-row sm:rounded-full sm:px-4 sm:text-base sm:focus-visible:outline-offset-2 ${
          isCurrent
            ? "text-accent-strong sm:bg-ink sm:text-surface"
            : "text-ink/70 hover:text-ink sm:text-ink sm:hover:bg-ink/5"
        }`}
      >
        <Icon
          className={`size-6 transition-transform duration-300 ease-out motion-reduce:transition-none sm:hidden ${isCurrent ? "-translate-y-0.5 scale-110" : ""}`}
        />
        {label}
      </Link>
    </li>
  );
}

/**
 * Navigation between the main screens. One element styled two ways, so screen readers meet it
 * once: a bar fixed to the bottom on phones (four screens and "More", in thumb reach) and pills
 * under the header from the `sm` breakpoint up, where every screen fits.
 */
export function AppTabs() {
  const pathname = usePathname();
  const isUnderMore = [MORE_PATH, ...MORE_SCREENS.map((screen) => screen.href)].some((href) =>
    isCurrentScreen(pathname, href),
  );
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] sm:static sm:border-0 sm:bg-transparent sm:pb-0 sm:shadow-none"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 sm:flex sm:max-w-none sm:justify-between sm:rounded-full sm:bg-surface sm:p-1 sm:shadow-sm">
        {MAIN_SCREENS.map((screen) => (
          <Tab key={screen.href} {...screen} isCurrent={isCurrentScreen(pathname, screen.href)} />
        ))}
        <Tab
          href={MORE_PATH}
          label="More"
          Icon={MoreIcon}
          isCurrent={isUnderMore}
          visibility="phone"
        />
        {MORE_SCREENS.map((screen) => (
          <Tab
            key={screen.href}
            {...screen}
            isCurrent={isCurrentScreen(pathname, screen.href)}
            visibility="wide"
          />
        ))}
      </ul>
    </nav>
  );
}
