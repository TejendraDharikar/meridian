import type { Alarm, AlarmAccess, Alarms } from "@/lib/alarms";

/** The phone's alarms in memory. `isAllowed` is the answer to Android's permission question. */
export function createFakeAlarms({ isAllowed = true }: { isAllowed?: boolean } = {}) {
  const scheduled = new Map<string, Alarm>();
  const access: AlarmAccess = { isAllowed: false, timing: "askable" };
  const alarms: Alarms = {
    access: () => Promise.resolve({ ...access }),
    ask: () => {
      access.isAllowed = isAllowed;
      return Promise.resolve(isAllowed);
    },
    askExactTiming: () => {
      access.timing = "exact";
      return Promise.resolve();
    },
    scheduledIds: () => Promise.resolve([...scheduled.keys()]),
    schedule: (alarm) => {
      scheduled.set(alarm.id, alarm);
      return Promise.resolve();
    },
    cancel: (id) => {
      scheduled.delete(id);
      return Promise.resolve();
    },
  };
  return { ...alarms, scheduled };
}
