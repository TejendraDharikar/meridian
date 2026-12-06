import type { CalendarMonth } from "@/lib/calendar-date";

export const MONEY_PATH = "/money";
/** The `?month=` of a month other than the current one. */
export const MONTH_PARAM = "month";
/** The `?view=` of a view other than the month view. */
export const VIEW_PARAM = "view";
/** The spending list's id, so the budget alert in the month totals can link to it. */
export const BUDGETS_SECTION_ID = "budgets";

/** Money has a single-month view and a view over several months ending at that month. */
export const MONEY_VIEWS = ["month", "trends"] as const;
export type MoneyView = (typeof MONEY_VIEWS)[number];
const DEFAULT_VIEW: MoneyView = "month";

/** The `?view=` value, or the month view for anything else. */
export function parseMoneyView(value: string | undefined): MoneyView {
  return MONEY_VIEWS.find((view) => view === value) ?? DEFAULT_VIEW;
}

/**
 * The Money screen for a month and view. The current month and the month view are left out of
 * the URL, so the everyday case stays plain `/money`.
 */
export function moneyPath(
  month: CalendarMonth,
  currentMonth: CalendarMonth,
  view: MoneyView = DEFAULT_VIEW,
): string {
  const params = new URLSearchParams();
  if (month !== currentMonth) params.set(MONTH_PARAM, month);
  if (view !== DEFAULT_VIEW) params.set(VIEW_PARAM, view);
  const query = params.toString();
  return query ? `${MONEY_PATH}?${query}` : MONEY_PATH;
}
