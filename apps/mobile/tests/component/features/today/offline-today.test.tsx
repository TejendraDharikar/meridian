import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { TodayScreen } from "@/features/today/today-screen";
import { makeActivity, problem } from "@tests/support/api-data";
import { createFakeDeviceStorage, type FakeDeviceStorage } from "@tests/support/device-storage";
import { createFakeDay } from "@tests/support/fake-day";
import type { SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates, waitInAct } from "@tests/support/wait";

// Saving to the phone trails each change by up to a second.
const SAVE_WAIT_MS = 1500;

/** The activity saves, not the request that adds the day's routines. */
const isWrite = ({ method, path }: SentRequest) =>
  method !== "GET" && path.startsWith("/v1/activities");

async function renderDay(day: ReturnType<typeof createFakeDay>, deviceStorage?: FakeDeviceStorage) {
  const app = await renderScreen(<TodayScreen />, {
    session: makeSession(),
    answer: day.answer,
    deviceStorage,
  });
  await screen.findByRole("button", { name: "Add with details" });
  return app;
}

async function setOnline(isOnline: boolean) {
  await act(() => {
    onlineManager.setOnline(isOnline);
  });
}

async function addActivity(title: string) {
  const user = userEvent.setup();
  await user.press(screen.getByRole("button", { name: "Add with details" }));
  await user.type(screen.getByLabelText("Title"), title);
  await user.press(screen.getByRole("button", { name: "Add" }));
}

async function tick(name: string) {
  await userEvent.setup().press(screen.getByRole("checkbox", { name }));
}

afterEach(async () => {
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("Today offline", () => {
  it("keeps adds and ticks on the phone, then sends them in order once back online", async () => {
    const run = makeActivity({ title: "Run", minutes: 30 });
    const day = createFakeDay([run]);
    const { sent } = await renderDay(day);
    await setOnline(false);

    await addActivity("Read");
    await tick("Run, 30m");

    expect(screen.queryByLabelText("Title")).not.toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Read", checked: false })).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: true })).toBeOnTheScreen();
    expect(screen.getByText("2 changes waiting to send. They'll go when you're back online."));
    expect(sent.filter(isWrite)).toEqual([]);

    await setOnline(true);

    await waitFor(() => {
      expect(screen.queryByText(/waiting to send|Sending/)).not.toBeOnTheScreen();
    });
    expect(sent.filter(isWrite).map((request) => request.method)).toEqual(["POST", "PATCH"]);
    expect([...day.saved.values()].map(({ title, isDone }) => ({ title, isDone }))).toEqual([
      { title: "Run", isDone: true },
      { title: "Read", isDone: false },
    ]);
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: true })).toBeOnTheScreen();
  });

  it("keeps a change made offline after the app is closed, and sends it on the next start", async () => {
    const day = createFakeDay([]);
    const deviceStorage = createFakeDeviceStorage();
    await renderDay(day, deviceStorage);
    await setOnline(false);
    await addActivity("Read");
    await waitInAct(SAVE_WAIT_MS);
    await screen.unmount();

    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: day.answer,
      deviceStorage,
    });

    expect(await screen.findByRole("checkbox", { name: "Read" })).toBeOnTheScreen();
    expect(screen.getByText(/^1 change waiting to send/)).toBeOnTheScreen();
    expect(sent.filter(isWrite)).toEqual([]);

    await setOnline(true);

    await waitFor(() => {
      expect(day.saved.size).toBe(1);
    });
    expect([...day.saved.values()][0]?.title).toBe("Read");
  });

  it("says when the server refuses a change made offline, until it is dismissed", async () => {
    const day = createFakeDay([makeActivity({ title: "Run", minutes: 30 })], (request) =>
      request.method === "PATCH"
        ? problem(404, "Not Found", "This activity was deleted on another device.")
        : undefined,
    );
    await renderDay(day);
    await setOnline(false);
    await tick("Run, 30m");

    await setOnline(true);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A change you made offline couldn't be saved:",
    );
    expect(
      screen.getByText("Today: This activity was deleted on another device."),
    ).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Run, 30m", checked: false })).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Dismiss" }));

    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });
});
