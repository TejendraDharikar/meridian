import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";

/** Answers Android's calendar with a day, or closes it without choosing when there is none. */
export function answerDatePicker(day?: { year: number; month: number; day: number }) {
  return jest.spyOn(DateTimePickerAndroid, "open").mockImplementation((options) => {
    if (!day) return;
    const date = new Date(day.year, day.month - 1, day.day);
    options.onValueChange?.({ nativeEvent: { timestamp: date.getTime(), utcOffset: 0 } }, date);
  });
}
