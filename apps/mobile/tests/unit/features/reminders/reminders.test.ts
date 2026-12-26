import { DEFAULT_REMINDER_SETTINGS } from "@/features/reminders/reminder-settings";
import { createReminders } from "@/features/reminders/reminders";
import { createDeviceRecord, REMINDERS_KEY } from "@/lib/device-record";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import { createFakeAlarms } from "@tests/support/fake-alarms";

const alarm = (id: string) => ({ id, at: new Date(), title: id, body: "" });

function setUp() {
  const deviceStorage = createFakeDeviceStorage();
  const alarms = createFakeAlarms();
  const record = createDeviceRecord(deviceStorage.storage, REMINDERS_KEY);
  return { alarms, deviceStorage, record, reminders: createReminders(record, alarms) };
}

describe("createReminders", () => {
  it("replaces the alarms of one kind and leaves the others", async () => {
    const { reminders, alarms } = setUp();
    reminders.change({ daily: true, plans: true });
    await reminders.replace("plans", [alarm("trek")]);
    await reminders.replace("daily", [alarm("mon"), alarm("tue")]);
    await reminders.replace("daily", [alarm("tue"), alarm("wed")]);

    expect([...alarms.scheduled.keys()].sort()).toEqual(["daily:tue", "daily:wed", "plans:trek"]);
  });

  it("cancels a kind when it is turned off, even with a change still waiting", async () => {
    const { reminders, alarms } = setUp();
    reminders.change({ daily: true });
    const waiting = reminders.replace("daily", [alarm("mon")]);
    reminders.change({ daily: false });
    await waiting;
    await reminders.replace("daily", [alarm("tue")]);

    expect(alarms.scheduled.size).toBe(0);
  });

  it("keeps its settings through a restart", async () => {
    const { reminders, record, alarms } = setUp();
    reminders.change({ daily: true, dailyTime: "21:30" });
    const restarted = createReminders(record, alarms);
    await restarted.load();

    expect(restarted.settings()).toMatchObject({ daily: true, dailyTime: "21:30" });
  });

  it("starts with everything off when the saved settings are damaged", async () => {
    const { reminders, deviceStorage } = setUp();
    deviceStorage.items.set(REMINDERS_KEY, '{"daily":"yes"}');
    await reminders.load();

    expect(reminders.settings()).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it("forgets the settings and every alarm", async () => {
    const { reminders, alarms, deviceStorage } = setUp();
    reminders.change({ plans: true });
    await reminders.replace("plans", [alarm("trek")]);
    await reminders.forget();

    expect(alarms.scheduled.size).toBe(0);
    expect(deviceStorage.items.has(REMINDERS_KEY)).toBe(false);
    expect(reminders.settings()).toEqual(DEFAULT_REMINDER_SETTINGS);
  });

  it("carries on after Android refuses an alarm", async () => {
    const { alarms, record } = setUp();
    const refusing = createReminders(record, {
      ...alarms,
      schedule: jest
        .fn(alarms.schedule)
        .mockRejectedValueOnce(new Error("Maximum limit of alarms reached")),
    });
    refusing.change({ daily: true });
    await refusing.replace("daily", [alarm("mon")]);
    await refusing.replace("daily", [alarm("mon")]);

    expect([...alarms.scheduled.keys()]).toEqual(["daily:mon"]);
  });
});
