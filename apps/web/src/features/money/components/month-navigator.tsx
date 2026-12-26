import { addMonths, type CalendarMonth, formatMonth } from "@/lib/calendar-date";

interface MonthNavigatorProps {
  month: CalendarMonth;
  currentMonth: CalendarMonth;
  onNavigate: (month: CalendarMonth) => void;
}

const NAV_BUTTON_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/10 px-3 font-semibold text-white hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-highlight";

/** Heading for the chosen month with previous / next buttons and a way back to this month. */
export function MonthNavigator({ month, currentMonth, onNavigate }: MonthNavigatorProps) {
  const isCurrent = month === currentMonth;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex-1 basis-40">
        <h1 className="font-display text-2xl sm:text-3xl font-bold">{formatMonth(month)}</h1>
        {isCurrent ? <p className="text-sm text-white/85">This month</p> : null}
      </div>
      <nav aria-label="Choose a month" className="flex items-center gap-2">
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label="Previous month"
          onClick={() => {
            onNavigate(addMonths(month, -1));
          }}
        >
          <span aria-hidden="true">←</span>
        </button>
        {isCurrent ? null : (
          <button
            type="button"
            className={NAV_BUTTON_CLASSES}
            onClick={() => {
              onNavigate(currentMonth);
            }}
          >
            This month
          </button>
        )}
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label="Next month"
          onClick={() => {
            onNavigate(addMonths(month, 1));
          }}
        >
          <span aria-hidden="true">→</span>
        </button>
      </nav>
    </div>
  );
}
