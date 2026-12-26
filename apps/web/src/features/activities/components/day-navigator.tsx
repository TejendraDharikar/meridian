import { addDays, type CalendarDate, formatLongDate } from "@/lib/calendar-date";

interface DayNavigatorProps {
  date: CalendarDate;
  today: CalendarDate;
  onNavigate: (date: CalendarDate) => void;
}

const NAV_BUTTON_CLASSES =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white/10 px-3 font-semibold text-white hover:bg-white/20 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-highlight";

/** Heading for the chosen day with previous / next buttons and a way back to today. */
export function DayNavigator({ date, today, onNavigate }: DayNavigatorProps) {
  const isToday = date === today;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex-1 basis-40">
        <h1 className="font-display text-3xl font-bold">
          {isToday ? "Today" : formatLongDate(date)}
        </h1>
        {isToday ? <p className="text-sm text-white/85">{formatLongDate(date)}</p> : null}
      </div>
      <nav aria-label="Choose a day" className="flex items-center gap-2">
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label="Previous day"
          onClick={() => {
            onNavigate(addDays(date, -1));
          }}
        >
          <span aria-hidden="true">←</span>
        </button>
        {isToday ? null : (
          <button
            type="button"
            className={NAV_BUTTON_CLASSES}
            onClick={() => {
              onNavigate(today);
            }}
          >
            Today
          </button>
        )}
        <button
          type="button"
          className={NAV_BUTTON_CLASSES}
          aria-label="Next day"
          onClick={() => {
            onNavigate(addDays(date, 1));
          }}
        >
          <span aria-hidden="true">→</span>
        </button>
      </nav>
    </div>
  );
}
