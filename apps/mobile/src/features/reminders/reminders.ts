import type { Alarm, Alarms } from "@/lib/alarms";
import type { DeviceRecord } from "@/lib/device-record";
import {
  DEFAULT_REMINDER_SETTINGS,
  REMINDER_KINDS,
  type ReminderKind,
  type ReminderSettings,
  reminderSettingsSchema,
} from "./reminder-settings";

/** The reminder settings and the alarms set on the phone for them (ADR 0034). */
export interface Reminders {
  alarms: Alarms;
  /** Reads the saved settings; until then every reminder counts as off. */
  load: () => Promise<void>;
  settings: () => ReminderSettings;
  subscribe: (listener: () => void) => () => void;
  /** Saves the changes at once. Turning a kind off cancels its alarms. */
  change: (changes: Partial<ReminderSettings>) => void;
  /** Makes these the only alarms of their kind. Does nothing while the kind is off. */
  replace: (kind: ReminderKind, alarms: readonly Alarm[]) => Promise<void>;
  /** Turns everything off and forgets it, for the next person to sign in on this phone. */
  forget: () => Promise<void>;
}

/** Alarm IDs start with their kind, so one kind can be replaced without touching the others. */
function idOf(kind: ReminderKind, alarm: Alarm): string {
  return `${kind}:${alarm.id}`;
}

export function createReminders(record: DeviceRecord, alarms: Alarms): Reminders {
  let settings = DEFAULT_REMINDER_SETTINGS;
  const listeners = new Set<() => void>();
  // One change to the alarms at a time, so an older one never undoes a newer one.
  let lastTask = Promise.resolve();

  const set = (next: ReminderSettings) => {
    settings = next;
    for (const listener of listeners) listener();
  };

  const setAlarms = (kind: ReminderKind, wanted: readonly Alarm[]) => {
    const task = async () => {
      // Checked when its turn comes: it may have been turned off while waiting.
      const kept = settings[kind] ? wanted : [];
      const keptIds = new Set(kept.map((alarm) => idOf(kind, alarm)));
      const scheduled = await alarms.scheduledIds();
      for (const id of scheduled) {
        if (id.startsWith(`${kind}:`) && !keptIds.has(id)) await alarms.cancel(id);
      }
      for (const alarm of kept) await alarms.schedule({ ...alarm, id: idOf(kind, alarm) });
    };
    // Android may refuse, for example when too many alarms are set. The next change tries again.
    lastTask = lastTask.then(task).catch(() => undefined);
    return lastTask;
  };

  return {
    alarms,
    async load() {
      const saved = reminderSettingsSchema.safeParse(await record.read());
      if (saved.success) set(saved.data);
    },
    settings: () => settings,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change(changes) {
      set({ ...settings, ...changes });
      void record.write(settings);
      for (const kind of REMINDER_KINDS) if (changes[kind] === false) void setAlarms(kind, []);
    },
    replace: setAlarms,
    async forget() {
      set(DEFAULT_REMINDER_SETTINGS);
      await Promise.all([record.write(null), ...REMINDER_KINDS.map((kind) => setAlarms(kind, []))]);
    },
  };
}
