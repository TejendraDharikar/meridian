import { pickDate } from "@/lib/date-picker";
import { type CalendarDate, formatFullDate } from "@/lib/dates";
import { PickerField } from "./picker-field";

interface DateFieldProps {
  label: string;
  value: CalendarDate;
  onChange: (date: CalendarDate) => void;
  error?: string | undefined;
}

/** A labelled date that opens Android's calendar when pressed. */
export function DateField({ label, value, onChange, error }: Readonly<DateFieldProps>) {
  return (
    <PickerField
      label={label}
      text={formatFullDate(value)}
      hint="Opens a calendar"
      error={error}
      onPress={() => {
        pickDate({ value, onPick: onChange });
      }}
    />
  );
}
