import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { type CalendarDate, phoneTimeOn } from "./dates";

// The picker works in the phone's time zone, so days go in and come out as local dates. Noon keeps
// clear of clock changes, which happen at night.
const NOON = "12:00";

const twoDigits = (value: number) => String(value).padStart(2, "0");

function fromLocalDate(date: Date): CalendarDate {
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
    value: phoneTimeOn(value, NOON),
    onValueChange: (_event, date) => {
      onPick(fromLocalDate(date));
    },
  });
}

interface PickTimeOptions {
  /** As `HH:MM`. */
  value: string;
  onPick: (time: string) => void;
}

// Any day without a clock change will do; only the time is used.
const ANY_DAY: CalendarDate = "2026-01-01";

/** Opens Android's clock on `value`; nothing happens when it is closed without choosing. */
export function pickTime({ value, onPick }: PickTimeOptions): void {
  DateTimePickerAndroid.open({
    mode: "time",
    value: phoneTimeOn(ANY_DAY, value),
    onValueChange: (_event, date) => {
      onPick(`${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`);
    },
  });
}
