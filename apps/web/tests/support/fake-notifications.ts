import { onTestFinished, vi } from "vitest";

interface ShownNotification {
  title: string;
  options?: NotificationOptions | undefined;
  onclick: (() => void) | null;
  close: () => void;
}

/**
 * Stands in for the browser's notifications, which jsdom lacks. `answer` is what the user picks
 * when asked. Returns what was shown, and lets a test change the permission afterwards.
 */
export function useFakeNotifications({
  permission = "granted",
  answer = "granted",
}: { permission?: NotificationPermission; answer?: NotificationPermission } = {}) {
  const shown: ShownNotification[] = [];
  class FakeNotification implements ShownNotification {
    static permission = permission;
    static requestPermission = vi.fn(() => {
      FakeNotification.permission = answer;
      return Promise.resolve(answer);
    });
    onclick: (() => void) | null = null;
    close = vi.fn();
    constructor(
      public title: string,
      public options?: NotificationOptions | undefined,
    ) {
      shown.push(this);
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  vi.stubGlobal("isSecureContext", true);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return {
    shown,
    titles: () => shown.map(({ title }) => title),
    requestPermission: FakeNotification.requestPermission,
    setPermission: (next: NotificationPermission) => {
      FakeNotification.permission = next;
    },
  };
}
