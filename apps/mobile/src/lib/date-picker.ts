import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import type { CalendarDate } from "./dates";

// The picker works in the phone's time zone, so days go in and come out as local dates. Noon keeps
// clear of clock changes, which happen at night.
const NOON = 12;

function toLocalDate(date: CalendarDate): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day, NOON);
}

function fromLocalDate(date: Date): CalendarDate {
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join("-");
}

interface PickDateOptions {
  value: CalendarDate;
  onPick: (date: CalendarDate) => void;
}

/** Opens Android's calendar on `value`; nothing happens when it is closed without choosing. */
export function pickDate({ value, onPick }: PickDateOptions): void {
  DateTimePickerAndroid.open({
    mode: "date",
    value: toLocalDate(value),
    onValueChange: (_event, date) => {
      onPick(fromLocalDate(date));
    },
  });
}
