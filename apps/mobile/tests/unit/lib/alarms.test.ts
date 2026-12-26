import * as Notifications from "expo-notifications";
import { createPhoneAlarms } from "@/lib/alarms";

jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExactAlarmPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const mocked = jest.mocked(Notifications);
const permission = (granted: boolean, canAskAgain = true) =>
  ({ granted, canAskAgain }) as Notifications.NotificationPermissionsStatus;

describe("createPhoneAlarms", () => {
  it("creates the channels before asking, as Android shows no question without one", async () => {
    mocked.requestPermissionsAsync.mockResolvedValue(permission(true));

    expect(await createPhoneAlarms().ask()).toBe(true);
    const lastChannel = Math.max(...mocked.setNotificationChannelAsync.mock.invocationCallOrder);
    expect(lastChannel).toBeLessThan(
      mocked.requestPermissionsAsync.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("still asks when the channels cannot be created, as in Expo Go", async () => {
    mocked.setNotificationChannelAsync.mockRejectedValueOnce(new Error("No provider"));
    mocked.requestPermissionsAsync.mockResolvedValue(permission(true));

    expect(await createPhoneAlarms().ask()).toBe(true);
  });

  it.each([
    [permission(true), "exact"],
    [permission(false), "askable"],
    [permission(false, false), "unavailable"],
  ])("tells how exact alarms can be (%#)", async (exact, timing) => {
    mocked.getPermissionsAsync.mockResolvedValue(permission(true));
    mocked.getExactAlarmPermissionsAsync.mockResolvedValue(exact);

    expect(await createPhoneAlarms().access()).toEqual({ isAllowed: true, timing });
  });

  it("sets only urgent alarms as alarm clocks", async () => {
    const alarm = { id: "a", at: new Date(), title: "", body: "" };
    await createPhoneAlarms().schedule({ ...alarm, isUrgent: true });
    await createPhoneAlarms().schedule(alarm);

    const triggers = mocked.scheduleNotificationAsync.mock.calls.map(([{ trigger }]) => trigger);
    expect(triggers).toEqual([
      expect.objectContaining({ delivery: "alarmClock", channelId: "rest-timer" }),
      expect.objectContaining({ delivery: "bestEffort", channelId: "reminders" }),
    ]);
  });
});
