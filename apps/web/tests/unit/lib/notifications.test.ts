import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { askForNotifications, notificationAccess, showNotification } from "@/lib/notifications";
import { useFakeNotifications } from "@tests/support/fake-notifications";

const REST_OVER = { tag: "rest", title: "Rest over", body: "Next set.", path: "/gym" };

function useServiceWorker(registration: object | undefined) {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: () => Promise.resolve(registration) },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("notification access", () => {
  it("is unsupported without the browser's notifications", () => {
    expect(notificationAccess()).toBe("unsupported");
  });

  it("is unsupported on a plain http address, where browsers refuse them", () => {
    useFakeNotifications();
    vi.stubGlobal("isSecureContext", false);

    expect(notificationAccess()).toBe("unsupported");
  });

  it("asks the user only while they have not answered", async () => {
    const { requestPermission } = useFakeNotifications({ permission: "default", answer: "denied" });

    expect(await askForNotifications()).toBe("denied");
    expect(await askForNotifications()).toBe("denied");
    expect(requestPermission).toHaveBeenCalledOnce();
  });
});

describe("showNotification", () => {
  it("shows nothing without permission", async () => {
    const { shown } = useFakeNotifications({ permission: "denied" });

    await showNotification(REST_OVER);

    expect(shown).toEqual([]);
  });

  it("shows it from the page when there is no service worker, and a click brings the page back", async () => {
    const focus = vi.spyOn(window, "focus").mockImplementation(() => undefined);
    window.history.pushState(null, "", REST_OVER.path);
    const { shown } = useFakeNotifications();

    await showNotification(REST_OVER);
    shown[0]?.onclick?.();

    expect(shown[0]).toMatchObject({
      title: "Rest over",
      options: { tag: "rest", body: "Next set." },
    });
    expect(shown[0]?.close).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
  });

  it("uses the service worker once it is running", async () => {
    const { shown } = useFakeNotifications();
    const showFromWorker = vi.fn(() => Promise.resolve());
    useServiceWorker({ active: {}, showNotification: showFromWorker });

    await showNotification(REST_OVER);

    expect(showFromWorker).toHaveBeenCalledWith(
      "Rest over",
      expect.objectContaining({ tag: "rest", data: "/gym" }),
    );
    expect(shown).toEqual([]);
  });

  it("does not wait for a service worker that is still installing", async () => {
    const { titles } = useFakeNotifications();
    useServiceWorker({ active: null });

    await showNotification(REST_OVER);

    expect(titles()).toEqual(["Rest over"]);
  });
});
