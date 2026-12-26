import { describe, expect, it, vi } from "vitest";
import { openPage } from "@/service-worker/open-page";

function tab(path: string) {
  return {
    url: `http://localhost${path}`,
    focus: vi.fn(() => Promise.resolve()),
    navigate: vi.fn(() => Promise.resolve()),
  };
}

function windowsWith(tabs: ReturnType<typeof tab>[]) {
  return { matchAll: () => Promise.resolve(tabs), openWindow: vi.fn(() => Promise.resolve()) };
}

describe("openPage", () => {
  it("brings forward the tab already on the page, without reloading it", async () => {
    const [money, gym] = [tab("/money"), tab("/gym?x=1")];

    await openPage(windowsWith([money, gym]), "/gym");

    expect(gym.focus).toHaveBeenCalled();
    expect(gym.navigate).not.toHaveBeenCalled();
    expect(money.focus).not.toHaveBeenCalled();
  });

  it("moves another open tab to the page", async () => {
    const money = tab("/money");

    await openPage(windowsWith([money]), "/gym");

    expect(money.focus).toHaveBeenCalled();
    expect(money.navigate).toHaveBeenCalledWith("/gym");
  });

  it("opens a new tab when none is left", async () => {
    const windows = windowsWith([]);

    await openPage(windows, "/gym");

    expect(windows.openWindow).toHaveBeenCalledWith("/gym");
  });
});
