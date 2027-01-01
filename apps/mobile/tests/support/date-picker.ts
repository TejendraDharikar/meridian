import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { type CalendarDate, phoneTimeOn } from "@/lib/dates";

/** Answers Android's calendar with a day, or closes it without choosing when there is none. */
export function answerDatePicker(day?: { year: number; month: number; day: number }) {
  return answerPicker(day && new Date(day.year, day.month - 1, day.day));
}

/** Answers Android's calendar with a day given as `YYYY-MM-DD`. */
export function answerDatePickerWith(date: CalendarDate) {
  return answerPicker(phoneTimeOn(date, "12:00"));
}

/** Answers Android's clock with a time, as `HH:MM`. */
export function answerTimePicker(time: string) {
  return answerPicker(phoneTimeOn("2026-01-01", time));
}

function answerPicker(date: Date | undefined) {
  return jest.spyOn(DateTimePickerAndroid, "open").mockImplementation((options) => {
    if (!date) return;
    options.onValueChange?.({ nativeEvent: { timestamp: date.getTime(), utcOffset: 0 } }, date);
  });
}
