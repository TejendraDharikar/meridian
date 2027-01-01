import { onlineManager } from "@tanstack/react-query";
import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import type { Metric, MetricEntry } from "@/features/metrics/types";
import type { BudgetProgress } from "@/features/money/types";
import { NeedsYouToday } from "@/features/today/needs-you-today";
import { TodayScreen } from "@/features/today/today-screen";
import { addDays, todayInTimeZone } from "@/lib/dates";
import { problem, USER } from "@tests/support/api-data";
import { createFakeDay } from "@tests/support/fake-day";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeMetrics } from "@tests/support/fake-metrics";
import { makeRule } from "@tests/support/fake-recurring";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { makePlan } from "@tests/support/plan-fixtures";
import { renderScreen } from "@tests/support/render";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";
import { waitForListUpdates } from "@tests/support/wait";

const TODAY = todayInTimeZone(USER.timeZone);
const HEADING = "Needs you today";

const SLEEP = makeMetric({ name: "Sleep", unit: "hours" });
const WEIGHT = makeMetric({ name: "Weight", unit: "kg" });
const WAIST = makeMetric({ name: "Waist", unit: "cm" });

const PLANS = [
  makePlan({ title: "Read 4 books", endDate: addDays(TODAY, -4), status: "OVERDUE" }),
  makePlan({ title: "Ship v1", endDate: addDays(TODAY, 1), status: "IN_PROGRESS" }),
  makePlan({ title: "Far away", endDate: addDays(TODAY, 30), status: "IN_PROGRESS" }),
];
const RENT = makeRule({ note: "Flat rent", nextDate: TODAY });
const OVER: BudgetProgress = {
  id: "transport",
  categoryId: "transport",
  categoryName: "Transport",
  amountMinor: 200_000,
  currency: "NPR",
  spentMinor: 300_000,
  remainingMinor: -100_000,
  status: "OVER",
};

interface Needs {
  metrics?: Metric[];
  entries?: MetricEntry[];
  override?: (request: SentRequest) => Response | undefined;
}

/** A server with a little of everything to attend to, and the given metrics. */
function createFakeNeeds({ metrics = [], entries = [], override }: Needs) {
  return createFakeMetrics({ metrics, entries }, (request) => {
    const answered = override?.(request);
    if (answered) return answered;
    if (request.path === "/v1/plans") return json({ items: PLANS, nextCursor: null });
    if (request.path === "/v1/recurring-transactions") return json({ items: [RENT] });
    if (request.path === "/v1/budgets") return json({ items: [OVER] });
    return undefined;
  });
}

async function renderCard(needs: Needs, { isMoneyLocked = false } = {}) {
  const fake = createFakeNeeds(needs);
  const app = await renderScreen(<NeedsYouToday today={TODAY} />, {
    session: makeSession(),
    answer: fake.answer,
    isMoneyLocked,
  });
  return { ...app, fake, user: userEvent.setup() };
}

describe("Needs you today", () => {
  afterEach(async () => {
    await waitForListUpdates();
    await act(() => {
      onlineManager.setOnline(true);
    });
  });

  it("gathers what wants attention from metrics, plans and money", async () => {
    await renderCard({
      metrics: [SLEEP, WEIGHT, WAIST],
      entries: [
        makeEntry({ metricId: SLEEP.id, date: TODAY }),
        // Weight is asked for weekly and the waist every four weeks.
        makeEntry({ metricId: WEIGHT.id, date: addDays(TODAY, -7) }),
        makeEntry({ metricId: WAIST.id, date: addDays(TODAY, -7) }),
      ],
    });

    expect(await screen.findByRole("header", { name: HEADING })).toBeOnTheScreen();
    expect(screen.getByLabelText("Today's Weight")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Today's Sleep")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Today's Waist")).not.toBeOnTheScreen();
    const links = screen
      .getAllByRole("link")
      .map(({ props }) => String(props.accessibilityLabel).replace(/\u00a0/g, " "));
    expect(links).toEqual([
      "Read 4 books, 4 days overdue",
      "Ship v1, 1 day left",
      "Flat rent, Due today · NPR 25,000.00",
      "Transport, Over budget · NPR 1,000.00",
    ]);
  });

  it("logs a value right here, and stops asking for it", async () => {
    const { fake, user } = await renderCard({ metrics: [SLEEP] });

    await user.type(await screen.findByLabelText("Today's Sleep"), "7.5");
    await user.press(screen.getByRole("button", { name: "Log Sleep" }));

    await waitFor(() => {
      expect(screen.queryByLabelText("Today's Sleep")).not.toBeOnTheScreen();
    });
    await waitFor(() => {
      expect(fake.values()).toEqual([[TODAY, 7.5]]);
    });
  });

  it("asks again and says so when the server refuses a value", async () => {
    let isRefusing = true;
    const { fake, user } = await renderCard({
      metrics: [SLEEP],
      override: ({ method }) =>
        method === "PUT" && isRefusing
          ? problem(500, "Internal Server Error", "Something went wrong on our side.")
          : undefined,
    });

    await user.type(await screen.findByLabelText("Today's Sleep"), "7.5");
    await user.press(screen.getByRole("button", { name: "Log Sleep" }));
    expect(await screen.findByText("Something went wrong on our side.")).toBeOnTheScreen();

    isRefusing = false;
    await user.clear(screen.getByLabelText("Today's Sleep"));
    await user.type(screen.getByLabelText("Today's Sleep"), "8");
    await user.press(screen.getByRole("button", { name: "Log Sleep" }));
    await waitFor(() => {
      expect(fake.values()).toEqual([[TODAY, 8]]);
    });
    expect(screen.queryByText("Something went wrong on our side.")).not.toBeOnTheScreen();
  });

  it("logs a value offline", async () => {
    const { user } = await renderCard({ metrics: [SLEEP] });
    await screen.findByLabelText("Today's Sleep");
    await act(() => {
      onlineManager.setOnline(false);
    });

    await user.type(screen.getByLabelText("Today's Sleep"), "7.5");
    await user.press(screen.getByRole("button", { name: "Log Sleep" }));

    await waitFor(() => {
      expect(screen.queryByLabelText("Today's Sleep")).not.toBeOnTheScreen();
    });
  });

  it("asks for three values at a time", async () => {
    const metrics = ["Sleep", "Water", "Steps", "Mood", "Reading"].map((name) =>
      makeMetric({ name }),
    );
    const { user } = await renderCard({ metrics });

    await screen.findByLabelText("Today's Steps");
    expect(screen.queryByLabelText("Today's Mood")).not.toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "2 more to log, Open Metrics" })).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Today's Sleep"), "7");
    await user.press(screen.getByRole("button", { name: "Log Sleep" }));
    expect(await screen.findByLabelText("Today's Mood")).toBeOnTheScreen();
  });

  it("leaves out amounts while Money is locked", async () => {
    await renderCard({}, { isMoneyLocked: true });

    expect(await screen.findByRole("link", { name: "Flat rent, Due today" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Transport, Over budget" })).toBeOnTheScreen();
    expect(screen.queryByText(/NPR/)).not.toBeOnTheScreen();
  });

  it("still shows the rest when one source cannot load", async () => {
    await renderCard({
      override: ({ path }) =>
        path === "/v1/plans" ? problem(500, "Internal Server Error", "Broken.") : undefined,
    });

    expect(await screen.findByText("Flat rent")).toBeOnTheScreen();
    expect(screen.queryByText("Read 4 books")).not.toBeOnTheScreen();
  });

  it("stays away when nothing needs attention", async () => {
    await renderScreen(<TodayScreen />, {
      session: makeSession(),
      answer: createFakeDay([]).answer,
    });
    await screen.findByText("Nothing planned for this day yet.");
    await waitForListUpdates();

    expect(screen.queryByText(HEADING)).not.toBeOnTheScreen();
  });

  it("belongs to today only", async () => {
    const day = createFakeDay([], ({ path }) =>
      path === "/v1/plans" ? json({ items: PLANS, nextCursor: null }) : undefined,
    );
    await renderScreen(<TodayScreen />, { session: makeSession(), answer: day.answer });
    expect(await screen.findByText(HEADING)).toBeOnTheScreen();

    await userEvent.setup().press(screen.getByRole("button", { name: "Previous day" }));

    expect(screen.getByText("Yesterday")).toBeOnTheScreen();
    expect(screen.queryByText(HEADING)).not.toBeOnTheScreen();
  });
});

// Apart from the rest: the test router fakes the timers that their cleanup waits for.
describe("Needs you today: links", () => {
  it("opens the screen a thing lives on", async () => {
    const { router } = await renderAuthRoutes(
      "/",
      { session: makeSession(), answer: createFakeNeeds({}).answer },
      () => <NeedsYouToday today={TODAY} />,
    );
    const user = userEvent.setup();

    await user.press(await screen.findByRole("link", { name: /^Ship v1/ }));
    expect(router.getPathname()).toBe("/more/plans");
  });
});
