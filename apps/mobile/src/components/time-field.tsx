import { pickTime } from "@/lib/date-picker";
import { formatClockTime } from "@/lib/dates";
import { PickerField } from "./picker-field";

interface TimeFieldProps {
  label: string;
  /** As `HH:MM`. */
  value: string;
  onChange: (time: string) => void;
}

/** A labelled time of day that opens Android's clock when pressed. */
export function TimeField({ label, value, onChange }: Readonly<TimeFieldProps>) {
  return (
    <PickerField
      label={label}
      text={formatClockTime(value)}
      hint="Opens a clock"
      onPress={() => {
        pickTime({ value, onPick: onChange });
      }}
    />
  );
}
