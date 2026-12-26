/** The browser's own notifications, shown while the app is open in a tab (ADR 0035). */
export interface AppNotification {
  /** One notification per tag: a second one, such as from another open tab, replaces the first. */
  tag: string;
  title: string;
  body: string;
  /** The page a click opens. */
  path: string;
}

/** "default" means the browser has not asked the user yet. */
export type NotificationAccess = NotificationPermission | "unsupported";

const ICON_PATH = "/icons/icon-192.png";

/** Browsers offer notifications only on https and localhost; iPhones only to an installed app. */
export function notificationAccess(): NotificationAccess {
  if (typeof window === "undefined") return "unsupported";
  if (!window.isSecureContext || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/** Asks the user if the browser has not done so yet. Call it from a click, or browsers refuse. */
export async function askForNotifications(): Promise<NotificationAccess> {
  if (notificationAccess() !== "default") return notificationAccess();
  return Notification.requestPermission();
}

function openFromPage(path: string): void {
  window.focus();
  // Already there: no reload, so nothing being typed is lost.
  if (window.location.pathname !== path) window.location.assign(path);
}

/**
 * Shows it through the service worker when there is one: Android's browsers allow nothing else,
 * and a click still works after the tab is closed. In development there is none (ADR 0025).
 */
export async function showNotification({ tag, title, body, path }: AppNotification): Promise<void> {
  if (notificationAccess() !== "granted") return;
  const options = { tag, body, icon: ICON_PATH };
  const registration =
    "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (registration?.active) {
    await registration.showNotification(title, { ...options, data: path });
    return;
  }
  const notification = new Notification(title, options);
  notification.onclick = () => {
    notification.close();
    openFromPage(path);
  };
}
