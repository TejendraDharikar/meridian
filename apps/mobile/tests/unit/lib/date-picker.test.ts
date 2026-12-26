import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { pickDate } from "@/lib/date-picker";
import { answerDatePicker } from "@tests/support/date-picker";

afterEach(() => {
  jest.restoreAllMocks();
});

describe("pickDate", () => {
  it("opens on the current day and gives the picked one, both in local time", () => {
    answerDatePicker({ year: 2027, month: 1, day: 5 });
    const onPick = jest.fn();
    pickDate({ value: "2026-12-31", onPick });

    const opened = jest.mocked(DateTimePickerAndroid.open).mock.calls[0]?.[0].value;
    expect([opened?.getFullYear(), opened?.getMonth(), opened?.getDate()]).toEqual([2026, 11, 31]);
    expect(onPick).toHaveBeenCalledWith("2027-01-05");
  });

  it("does nothing when the calendar is closed without choosing", () => {
    answerDatePicker();
    const onPick = jest.fn();
    pickDate({ value: "2026-12-31", onPick });

    expect(onPick).not.toHaveBeenCalled();
  });
});
