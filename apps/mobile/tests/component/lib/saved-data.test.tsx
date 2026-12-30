import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react-native";
import { MoneyScreen } from "@/features/money/money-screen";
import { TodayScreen } from "@/features/today/today-screen";
import { todayInTimeZone } from "@/lib/dates";
import { SAVED_DATA_KEY } from "@/lib/saved-data";
import { makeActivity, makeCategory, makeTransaction, USER } from "@tests/support/api-data";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMoney } from "@tests/support/fake-money";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates, waitInAct } from "@tests/support/wait";

// Saving trails each change by up to a second.
const SAVE_WAIT_MS = 1500;

function api(request: SentRequest) {
  if (request.path === "/v1/me") return json(USER);
  if (request.path === "/v1/metrics") return json({ items: [], nextCursor: null });
  if (request.path === "/v1/insights") return json(makeInsights({ totals: NOTHING }));
  return json({ items: [makeActivity({ title: "Run", minutes: 30 })], nextCursor: null });
}

/** Opens Today online, waits until its data is saved on the "phone", then closes the app. */
async function loadTodayOnline() {
  const deviceStorage = createFakeDeviceStorage();
  const app = await renderScreen(<TodayScreen />, {
    session: makeSession(),
    answer: api,
    deviceStorage,
  });
  await screen.findByRole("checkbox", { name: "Run, 30m" });
  await waitInAct(SAVE_WAIT_MS);
  expect(deviceStorage.items.get(SAVED_DATA_KEY)).toContain("Run");
  await screen.unmount();
  return { ...app, deviceStorage };
}

afterEach(async () => {
  await waitForListUpdates();
  onlineManager.setOnline(true);
});

describe("data saved on the phone", () => {
  it("opens Today offline with what was last loaded, and asks the server for nothing", async () => {
    const { deviceStorage } = await loadTodayOnline();
    await act(() => {
      onlineManager.setOnline(false);
    });

    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: api,
      deviceStorage,
    });

    expect(await screen.findByRole("checkbox", { name: "Run, 30m" })).toBeOnTheScreen();
    expect(screen.getByText("Hello, Sita")).toBeOnTheScreen();
    expect(screen.getByText(/You're offline/)).toBeOnTheScreen();
    expect(sent).toEqual([]);
  });

  it("loads again once the connection is back, as the saved copy may be out of date", async () => {
    const { deviceStorage } = await loadTodayOnline();
    await act(() => {
      onlineManager.setOnline(false);
    });
    const { sent } = await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: api,
      deviceStorage,
    });
    await screen.findByRole("checkbox", { name: "Run, 30m" });

    await act(() => {
      onlineManager.setOnline(true);
    });

    await waitFor(() => {
      expect(sent.map((request) => request.path)).toContain("/v1/activities");
    });
  });

  it("drops data saved by a build with a different API contract", async () => {
    const { deviceStorage } = await loadTodayOnline();
    await act(() => {
      onlineManager.setOnline(false);
    });

    await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: api,
      deviceStorage,
      contractHash: "newer-contract",
    });

    expect(await screen.findByText("Loading…")).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
  });

  it("forgets the cache and the saved copy", async () => {
    const { deviceStorage, savedData, queryClient } = await loadTodayOnline();

    await savedData.forget();

    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    // A save already on its way may still land, but it holds nothing.
    await waitInAct(SAVE_WAIT_MS);
    expect(deviceStorage.items.get(SAVED_DATA_KEY) ?? "").not.toContain("Run");
  });

  it("opens Money offline with its categories, which are saved as plain data", async () => {
    const food = makeCategory({ name: "Food", kind: "EXPENSE" });
    const fake = createFakeMoney({
      categories: [food],
      transactions: [
        makeTransaction({
          date: todayInTimeZone(USER.timeZone),
          categoryId: food.id,
          note: "momo",
          amountMinor: 45_000,
        }),
      ],
    });
    const momoRow = "Food, expense, NPR\u00a0450.00, momo";
    const deviceStorage = createFakeDeviceStorage();
    await renderScreen(<MoneyScreen />, {
      session: makeSession(),
      answer: fake.answer,
      deviceStorage,
    });
    await screen.findByLabelText(momoRow);
    await waitInAct(SAVE_WAIT_MS);
    await screen.unmount();
    await act(() => {
      onlineManager.setOnline(false);
    });

    await renderScreen(<MoneyScreen />, {
      session: makeSession(),
      answer: fake.answer,
      deviceStorage,
    });

    expect(await screen.findByLabelText(momoRow)).toBeOnTheScreen();
  });
});
