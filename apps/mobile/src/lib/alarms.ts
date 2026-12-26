import * as Notifications from "expo-notifications";

/** A notification the phone shows by itself at a set time, even when the app is closed. */
export interface Alarm {
  /** Scheduling another alarm with the same ID replaces the first. */
  id: string;
  at: Date;
  title: string;
  body: string;
  /** Rings on the second and vibrates, where Android allows it. For the rest timer only. */
  isUrgent?: boolean;
}

/**
 * What Android lets the app do. Without exact timing, alarms can come minutes late. "unavailable"
 * means the app cannot even ask for it.
 */
export interface AlarmAccess {
  isAllowed: boolean;
  timing: "exact" | "askable" | "unavailable";
}

/** The phone's notifications, behind an interface so tests can pass a fake. */
export interface Alarms {
  access: () => Promise<AlarmAccess>;
  /** Asks to show notifications. False when refused now or earlier. */
  ask: () => Promise<boolean>;
  /** Opens Android's setting for exact alarms, and resolves when the user comes back. */
  askExactTiming: () => Promise<void>;
  scheduledIds: () => Promise<string[]>;
  schedule: (alarm: Alarm) => Promise<void>;
  cancel: (id: string) => Promise<void>;
}

// Android's settings list these by name, and keep the user's choices under the ID.
const REMINDER_CHANNEL = { id: "reminders", name: "Reminders" };
const URGENT_CHANNEL = { id: "rest-timer", name: "Rest timer" };
/** Wait, buzz, pause, buzz. */
const URGENT_VIBRATION_MS = [0, 400, 200, 400];

/** Android shows no permission question until a channel exists. */
async function createChannels(): Promise<void> {
  await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL.id, {
    name: REMINDER_CHANNEL.name,
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(URGENT_CHANNEL.id, {
    name: URGENT_CHANNEL.name,
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: URGENT_VIBRATION_MS,
  });
}

/** With the app open, the rest timer on screen already says and vibrates that the rest is over. */
function showWhileAppIsOpen({ request }: Notifications.Notification) {
  const isShown = request.content.data?.isUrgent !== true;
  return Promise.resolve({
    shouldShowBanner: isShown,
    shouldShowList: isShown,
    shouldPlaySound: isShown,
    shouldSetBadge: false,
  });
}

export function createPhoneAlarms(): Alarms {
  Notifications.setNotificationHandler({ handleNotification: showWhileAppIsOpen });
  return {
    async access() {
      const [allowed, exact] = await Promise.all([
        Notifications.getPermissionsAsync(),
        Notifications.getExactAlarmPermissionsAsync(),
      ]);
      const askable = exact.canAskAgain ? "askable" : "unavailable";
      return { isAllowed: allowed.granted, timing: exact.granted ? "exact" : askable };
    },
    async ask() {
      // Expo Go 58 cannot create channels (expo/expo#53907). Alarms then use the library's own
      // channel, so reminders still come; only their names in Android's settings differ.
      await createChannels().catch(() => undefined);
      return (await Notifications.requestPermissionsAsync()).granted;
    },
    async askExactTiming() {
      await Notifications.requestExactAlarmPermissionsAsync();
    },
    async scheduledIds() {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      return scheduled.map(({ identifier }) => identifier);
    },
    async schedule({ id, at, title, body, isUrgent = false }) {
      await Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title, body, data: { isUrgent } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId: isUrgent ? URGENT_CHANNEL.id : REMINDER_CHANNEL.id,
          // Some phones put off ordinary alarms by minutes to save battery, but not alarm clocks.
          delivery: isUrgent ? "alarmClock" : "bestEffort",
        },
      });
    },
    async cancel(id) {
      await Notifications.cancelScheduledNotificationAsync(id);
    },
  };
}
