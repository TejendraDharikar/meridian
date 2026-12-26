/** The parts of the browser's `WindowClient` and `Clients` used here. */
interface AppWindow {
  url: string;
  focus: () => Promise<unknown>;
  navigate: (path: string) => Promise<unknown>;
}

interface AppWindows {
  matchAll: (options: { type: "window" }) => Promise<readonly AppWindow[]>;
  openWindow: (path: string) => Promise<unknown>;
}

/**
 * Brings the app to the front on the given page. A tab already there is preferred and is not
 * reloaded, so nothing being typed in it is lost.
 */
export async function openPage(windows: AppWindows, path: string): Promise<void> {
  const open = await windows.matchAll({ type: "window" });
  const isOnPage = (window: AppWindow) => new URL(window.url).pathname === path;
  const target = open.find(isOnPage) ?? open[0];
  if (!target) {
    await windows.openWindow(path);
    return;
  }
  // First, because the click only allows it for a moment.
  await target.focus();
  if (!isOnPage(target)) await target.navigate(path);
}
