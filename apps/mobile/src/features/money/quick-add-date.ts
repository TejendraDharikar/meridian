// Copied from apps/web/src/features/money/quick-add-date.ts. Keep the two the same; share them on a
// third copy.

import { addDays, type CalendarDate, isCalendarDate } from "@/lib/dates";

const DAYS_PER_WEEK = 7;
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAME =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

/** The latest such day up to today, as money is mostly entered after it moved. */
function latestDayOfMonth(day: string, monthName: string, today: CalendarDate) {
  const month = MONTHS.indexOf(monthName.slice(0, 3).toLowerCase()) + 1;
  const monthAndDay = `${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
  const year = Number(today.slice(0, 4));
  const thisYear = `${String(year)}-${monthAndDay}`;
  return thisYear <= today ? thisYear : `${String(year - 1)}-${monthAndDay}`;
}

/** "friday" can be today; "last friday" cannot. */
function latestWeekday(name: string, isLast: boolean, today: CalendarDate): CalendarDate {
  const todayIndex = new Date(`${today}T00:00:00Z`).getUTCDay();
  const daysAgo =
    (todayIndex - WEEKDAYS.indexOf(name.toLowerCase()) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  return addDays(today, -(isLast && daysAgo === 0 ? DAYS_PER_WEEK : daysAgo));
}

interface DateWords {
  pattern: RegExp;
  toDate: (groups: readonly (string | undefined)[], today: CalendarDate) => CalendarDate;
}

/** Tried in order: "day before yesterday" must go before "yesterday". */
const DATE_WORDS: readonly DateWords[] = [
  { pattern: /\b(?:on )?(\d{4}-\d{2}-\d{2})\b/gi, toDate: ([date = ""]) => date },
  {
    pattern: /\b(?:the )?day before yesterday\b/gi,
    toDate: (_, today) => addDays(today, -2),
  },
  { pattern: /\byesterday\b/gi, toDate: (_, today) => addDays(today, -1) },
  { pattern: /\btoday\b/gi, toDate: (_, today) => today },
  {
    pattern: /\b(\d{1,3}) days? ago\b/gi,
    toDate: ([days], today) => addDays(today, -Number(days)),
  },
  {
    pattern: new RegExp(`\\b(?:on )?(last )?(${WEEKDAYS.join("|")})\\b`, "gi"),
    toDate: ([last, name = ""], today) => latestWeekday(name, last !== undefined, today),
  },
  {
    pattern: new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)? ${MONTH_NAME}\\b`, "gi"),
    toDate: ([day = "", month = ""], today) => latestDayOfMonth(day, month, today),
  },
  {
    pattern: new RegExp(`\\b(?:on )?${MONTH_NAME} (\\d{1,2})(?:st|nd|rd|th)?\\b`, "gi"),
    toDate: ([month = "", day = ""], today) => latestDayOfMonth(day, month, today),
  },
];

/** Takes the days named in the text out of it. A date that does not exist, like 31 Feb, stays in. */
export function takeDates(
  text: string,
  today: CalendarDate,
): { dates: CalendarDate[]; rest: string } {
  const dates: CalendarDate[] = [];
  let rest = text;
  for (const { pattern, toDate } of DATE_WORDS) {
    rest = rest.replace(pattern, (match: string, ...details: unknown[]) => {
      const groups = details.map((part) => (typeof part === "string" ? part : undefined));
      const date = toDate(groups, today);
      if (!isCalendarDate(date)) return match;
      dates.push(date);
      return " ";
    });
  }
  return { dates, rest };
}
