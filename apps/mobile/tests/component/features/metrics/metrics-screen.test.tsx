import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { MetricsScreen } from "@/features/metrics/metrics-screen";
import { addDays, formatShortDate, todayInTimeZone } from "@/lib/dates";
import { answerAlerts } from "@tests/support/alerts";
import { problem, USER } from "@tests/support/api-data";
import { createFakeDeviceStorage } from "@tests/support/device-storage";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeMetrics } from "@tests/support/fake-metrics";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const TODAY = todayInTimeZone(USER.timeZone);
const YESTERDAY = addDays(TODAY, -1);
const SLEEP = makeMetric({ goalMin: 7 });

const button = (name: string | RegExp) => screen.getByRole("button", { name });

function fakeSleep(override?: (request: SentRequest) => Response | undefined) {
  return createFakeMetrics(
    {
      metrics: [SLEEP],
      entries: [makeEntry({ metricId: SLEEP.id, date: YESTERDAY, value: 7 })],
    },
    override,
  );
}

async function renderMetrics(
  fake: ReturnType<typeof createFakeMetrics>,
  deviceStorage = createFakeDeviceStorage(),
) {
  const app = await renderScreen(<MetricsScreen />, {
    session: makeSession(),
    answer: fake.answer,
    deviceStorage,
  });
  return { ...app, user: userEvent.setup(), deviceStorage };
}

async function setOnline(isOnline: boolean) {
  await act(() => {
    onlineManager.setOnline(isOnline);
  });
}

afterEach(() => {
  jest.restoreAllMocks();
  onlineManager.setOnline(true);
});

describe("Metrics: logging", () => {
  it("does not ask for a weight logged this week, or call it a streak", async () => {
    const weight = makeMetric({ name: "Weight", unit: "kg" });
    const entries = [makeEntry({ metricId: weight.id, date: YESTERDAY, value: 77 })];
    await renderMetrics(createFakeMetrics({ metrics: [weight], entries }));

    expect(await screen.findByText("Nothing to log")).toBeOnTheScreen();
    expect(await screen.findByText("77 kg")).toBeOnTheScreen();
    expect(screen.queryByText(/streak/)).not.toBeOnTheScreen();
  });

  it("logs today's value, extends the streak and celebrates the goal", async () => {
    const fake = fakeSleep();
    const { user } = await renderMetrics(fake);
    expect(await screen.findByText("Goal at least 7 hours · 1-day streak")).toBeOnTheScreen();
    expect(screen.getByText("0 of 1 logged")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Today's Sleep"), "7.5");
    await user.press(button("Log Sleep"));

    expect(await screen.findByText("Goal reached!")).toBeOnTheScreen();
    expect(screen.getByText("7.5 hours")).toBeOnTheScreen();
    expect(screen.getByText("Today · +0.5 since yesterday")).toBeOnTheScreen();
    expect(screen.getByText("Goal at least 7 hours · 2-day streak")).toBeOnTheScreen();
    expect(screen.getByText("1 of 1 logged")).toBeOnTheScreen();
    expect(screen.getByLabelText("Today's Sleep")).toHaveDisplayValue("");
    expect(fake.values()).toContainEqual([TODAY, 7.5]);
  });

  it("does not celebrate a value that misses the goal", async () => {
    const { user } = await renderMetrics(fakeSleep());
    await user.type(await screen.findByLabelText("Today's Sleep"), "5");
    await user.press(button("Log Sleep"));

    expect(await screen.findByText("Today · −2 since yesterday")).toBeOnTheScreen();
    expect(screen.queryByText("Goal reached!")).not.toBeOnTheScreen();
  });

  it("asks for a number and sends nothing", async () => {
    const fake = fakeSleep();
    const { user } = await renderMetrics(fake);
    await user.type(await screen.findByLabelText("Today's Sleep"), "lots");
    await user.press(button("Log Sleep"));

    expect(screen.getByText("Enter a number, such as 7.5")).toBeOnTheScreen();
    expect(fake.values()).toHaveLength(1);
  });

  it("fills in, corrects and removes an earlier day, but never a future one", async () => {
    const fake = fakeSleep();
    const { user } = await renderMetrics(fake);
    await screen.findByText("7 hours");
    expect(button("Next day")).toBeDisabled();

    await user.press(button("Previous day"));
    expect(screen.getByText("1 of 1 logged")).toBeOnTheScreen();
    await user.type(screen.getByLabelText("Yesterday's Sleep"), "8");
    await user.press(button("Log Sleep"));
    expect(await screen.findByText("8 hours")).toBeOnTheScreen();

    answerAlerts("Cancel", "Delete");
    await user.press(button("Remove Sleep for Yesterday"));
    expect(screen.getByText("8 hours")).toBeOnTheScreen();
    await user.press(button("Remove Sleep for Yesterday"));
    expect(await screen.findByText("Nothing logged yet")).toBeOnTheScreen();

    await user.press(button("Previous day"));
    const day = addDays(TODAY, -2);
    await user.type(screen.getByLabelText(`Sleep on ${formatShortDate(day)}`), "6");
    await user.press(button("Log Sleep"));
    await waitFor(() => {
      expect(fake.values()).toEqual([[day, 6]]);
    });
  });

  it("gives a refused value back and says so", async () => {
    const fake = fakeSleep((request) =>
      request.method === "PUT" ? problem(400, "Bad Request", "That day is over.") : undefined,
    );
    const { user } = await renderMetrics(fake);
    await user.type(await screen.findByLabelText("Today's Sleep"), "8");
    await user.press(button("Log Sleep"));

    expect(await screen.findByText("That day is over.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Today's Sleep")).toHaveDisplayValue("8");
    expect(screen.getByText("7 hours")).toBeOnTheScreen();
  });
});

describe("Metrics: offline", () => {
  it("shows a queued value, keeps it through a restart, and sends the last one typed", async () => {
    const fake = fakeSleep();
    const { user, deviceStorage } = await renderMetrics(fake);
    await screen.findByText("7 hours");
    await setOnline(false);
    for (const value of ["6", "9"]) {
      await user.type(screen.getByLabelText("Today's Sleep"), value);
      await user.press(button("Log Sleep"));
    }
    expect(screen.getByText("9 hours")).toBeOnTheScreen();
    expect(screen.getByText(/^2 changes waiting to send/)).toBeOnTheScreen();
    expect(fake.values()).toHaveLength(1);
    await waitFor(() => {
      expect(JSON.stringify([...deviceStorage.items]).match(/saveMetricEntry/g)).toHaveLength(2);
    });
    await screen.unmount();
    onlineManager.setOnline(true);

    await renderMetrics(fake, deviceStorage);

    await waitFor(() => {
      expect(fake.values()).toContainEqual([TODAY, 9]);
    });
    expect(await screen.findByText("9 hours")).toBeOnTheScreen();
  });

  it("names Metrics when a queued value is refused", async () => {
    const fake = fakeSleep((request) =>
      request.method === "PUT" ? problem(404, "Not Found", "No such metric.") : undefined,
    );
    const { user } = await renderMetrics(fake);
    await screen.findByText("7 hours");
    await setOnline(false);
    await user.type(screen.getByLabelText("Today's Sleep"), "8");
    await user.press(button("Log Sleep"));
    await setOnline(true);

    expect(await screen.findByText(/Metrics.*No such metric\./)).toBeOnTheScreen();
    expect(screen.getByText("7 hours")).toBeOnTheScreen();
  });
});

describe("Metrics: managing", () => {
  it("adds from the library and stays open for the next one", async () => {
    const fake = createFakeMetrics({});
    const { user } = await renderMetrics(fake);
    await user.press(
      await screen.findByRole("button", { name: "Add Water, Goal at least 8 glasses" }),
    );

    expect(await screen.findByLabelText("Today's Water")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Add Water/ })).not.toBeOnTheScreen();
    expect(button("Add Mood, 1-5")).toBeOnTheScreen();
    expect([...fake.metrics.values()][0]).toMatchObject({ unit: "glasses", goalMin: 8 });
  });

  it("checks a metric of one's own, and explains a name already taken", async () => {
    const fake = fakeSleep();
    const { user } = await renderMetrics(fake);
    await user.press(await screen.findByRole("button", { name: "Add a metric" }));
    await user.press(button("Make your own"));
    await user.type(screen.getByLabelText("Daily goal: at least (optional)"), "5");
    await user.type(screen.getByLabelText("Daily goal: at most (optional)"), "4");
    await user.press(button("Save metric"));
    expect(screen.getByText("Enter a name")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Name"), "Sleep");
    await user.press(button("Save metric"));
    expect(screen.getByText("Enter a value at or above the lower goal")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Daily goal: at most (optional)"), "5");
    await user.press(button("Save metric"));
    expect(await screen.findByText("You already have a metric with this name")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Name"), " walks");
    await user.press(button("Save metric"));
    expect(await screen.findByLabelText("Today's Sleep walks")).toBeOnTheScreen();
  });

  it("edits a metric, and removes its goal and unit when they are emptied", async () => {
    const fake = fakeSleep();
    const { user } = await renderMetrics(fake);
    await user.press(await screen.findByRole("button", { name: "Edit Sleep" }));
    await user.clear(screen.getByLabelText("Unit (optional)"));
    await user.clear(screen.getByLabelText("Daily goal: at least (optional)"));
    await user.press(button("Save metric"));

    expect(await screen.findByLabelText("Today's Sleep")).toBeOnTheScreen();
    expect(fake.metrics.get(SLEEP.id)).toMatchObject({ unit: null, goalMin: null });
  });

  it("deletes one after asking", async () => {
    const { user } = await renderMetrics(fakeSleep());
    answerAlerts("Delete");
    await user.press(await screen.findByRole("button", { name: "Delete Sleep" }));

    expect(await screen.findByText(/^No metrics yet/)).toBeOnTheScreen();
  });

  it("shows the last 30 days with the goal", async () => {
    const { user } = await renderMetrics(fakeSleep());
    await screen.findByText("7 hours");
    await user.press(button("History of Sleep"));

    expect(
      screen.getByLabelText(
        `Sleep, last 30 days: ${formatShortDate(YESTERDAY)} 7 hours. Goal at least 7 hours`,
      ),
    ).toBeOnTheScreen();
  });
});

describe("Metrics: loading", () => {
  it("still lets a value be logged when the earlier ones fail to load", async () => {
    await renderMetrics(
      fakeSleep((request) =>
        request.path.endsWith("/entries") ? problem(500, "Server error", "") : undefined,
      ),
    );

    expect(await screen.findByText(/^Some values could not be loaded/)).toBeOnTheScreen();
    expect(screen.getByText("Values could not load")).toBeOnTheScreen();
    expect(screen.getByLabelText("Today's Sleep")).toBeOnTheScreen();
  });

  it("explains when the metrics themselves fail to load", async () => {
    await renderMetrics(
      fakeSleep((request) =>
        request.path === "/v1/metrics" ? problem(500, "Server error", "") : undefined,
      ),
    );

    expect(await screen.findByText(/^Could not load your metrics/)).toBeOnTheScreen();
  });
});
