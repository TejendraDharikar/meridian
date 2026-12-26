"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreIcon } from "./icons";
import {
  type AppScreen,
  type Area,
  isCurrentScreen,
  MAIN_SCREENS,
  MORE_PATH,
  MORE_SCREENS,
} from "./screens";

/** Which width a tab is for: phones have "More", wider screens list its screens instead. */
type TabVisibility = "always" | "phone" | "wide";
const VISIBILITY_CLASSES: Record<TabVisibility, string> = {
  always: "flex",
  phone: "flex sm:hidden",
  wide: "hidden sm:flex",
};

interface TabProps extends Pick<AppScreen, "href" | "label" | "Icon"> {
  /** "More" belongs to no area. */
  area?: Area;
  isCurrent: boolean;
  visibility?: TabVisibility;
}

function Tab({ area, href, label, Icon, isCurrent, visibility = "always" }: TabProps) {
  return (
    <li data-area={area} className={VISIBILITY_CLASSES[visibility]}>
      <Link
        href={href}
        aria-current={isCurrent ? "page" : undefined}
        className={`group flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-[color,background-color,transform] duration-150 active:scale-95 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent rounded-2xl sm:min-h-11 sm:flex-none sm:flex-row sm:gap-2 sm:rounded-full sm:px-3 sm:text-sm md:px-4 md:text-base lg:flex-1 lg:justify-start lg:gap-3 lg:rounded-2xl ${
          isCurrent
            ? "nav-current text-area"
            : "text-ink/70 hover:text-ink sm:text-ink sm:hover:bg-ink/5"
        }`}
      >
        <Icon
          className={`size-6 transition-transform duration-300 ease-out motion-reduce:transition-none sm:hidden lg:block lg:text-area ${isCurrent ? "scale-110" : "lg:group-hover:scale-110"}`}
        />
        {label}
      </Link>
    </li>
  );
}

/**
 * Navigation between the main screens. One element styled two ways, so screen readers meet it
 * once: a bar fixed to the bottom on phones (four screens and "More", in thumb reach), pills under
 * the header from `sm` up, where every screen fits, and a side menu from `lg` up.
 */
export function AppTabs() {
  const pathname = usePathname();
  const isUnderMore = [MORE_PATH, ...MORE_SCREENS.map((screen) => screen.href)].some((href) =>
    isCurrentScreen(pathname, href),
  );
  const currentArea = [...MAIN_SCREENS, ...MORE_SCREENS].find((screen) =>
    isCurrentScreen(pathname, screen.href),
  )?.area;
  const hasCurrentTab = currentArea !== undefined || isUnderMore;
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] sm:relative sm:z-0 sm:rounded-full sm:border-0 sm:p-1 sm:shadow-sm lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none"
    >
      {hasCurrentTab ? (
        <span
          aria-hidden="true"
          data-area={currentArea}
          className="nav-highlight rounded-2xl max-sm:scale-90 sm:rounded-full lg:rounded-2xl"
        />
      ) : null}
      <ul className="relative mx-auto grid max-w-md grid-cols-5 sm:flex sm:max-w-none sm:justify-between lg:flex-col lg:gap-1">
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
