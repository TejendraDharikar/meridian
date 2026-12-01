import Link from "next/link";
import type { CalendarMonth } from "@/lib/calendar-date";
import { type MoneyView, moneyPath } from "../routes";

const TAB_LABELS: Record<MoneyView, string> = { month: "Month", trends: "Trends" };
const TABS: readonly MoneyView[] = ["month", "trends"];

interface MoneyViewTabsProps {
  view: MoneyView;
  month: CalendarMonth;
  currentMonth: CalendarMonth;
}

/**
 * Switches between this month and the trend over several months. They are links, so the view is
 * in the URL and back, refresh and sharing keep it.
 */
export function MoneyViewTabs({ view, month, currentMonth }: MoneyViewTabsProps) {
  return (
    <nav aria-label="Money views" className="w-full sm:w-auto">
      <ul className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1 shadow-sm sm:w-fit">
        {TABS.map((tab) => {
          const isCurrent = tab === view;
          return (
            <li key={tab}>
              <Link
                href={moneyPath(month, currentMonth, tab)}
                aria-current={isCurrent ? "page" : undefined}
                className={`inline-flex min-h-11 w-full items-center justify-center rounded-full px-6 font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  isCurrent ? "bg-ink text-surface" : "text-ink hover:bg-ink/5"
                }`}
              >
                {TAB_LABELS[tab]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
