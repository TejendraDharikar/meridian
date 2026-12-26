import { fireEvent, screen, userEvent } from "@testing-library/react-native";
import { InsightsScreen } from "@/features/insights/insights-screen";
import type { Insights } from "@/features/insights/types";
import { problem, USER } from "@tests/support/api-data";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { makeInsights, NOTHING } from "@tests/support/insights-data";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

// A Saturday, so the week still has a day to come.
const NOW = new Date("2026-12-26T06:00:00Z");

async function renderInsights(
  insights: Insights,
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  const app = await renderScreen(<InsightsScreen />, {
    session: makeSession(),
    answer: (request) => override(request) ?? json(request.path === "/v1/me" ? USER : insights),
  });
  return { ...app, user: userEvent.setup() };
}

beforeEach(() => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "queueMicrotask",
      "nextTick",
      "performance",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
    ],
  });
});
afterEach(() => {
  jest.useRealTimers();
});

describe("InsightsScreen", () => {
  it("compares mood on workout days and rest days, once there are enough of both", async () => {
    const mood = {
      metricId: "mood",
      name: "Mood",
      unit: "1-5",
      goalMin: null,
      goalMax: null,
      average: 4,
      previousAverage: null,
      daysLogged: 6,
      buckets: [5, 5, 5, 3, 3, 3],
    };
    const buckets = mood.buckets.map((_, index) => ({
      start: `2026-12-0${String(index + 1)}`,
      totals: { ...NOTHING, workouts: index < 3 ? 1 : 0 },
    }));
    await renderInsights(makeInsights({ period: "MONTH", buckets, metrics: [mood] }));

    expect(await screen.findByText("Mood and training")).toBeOnTheScreen();
    expect(screen.getByLabelText("Workout days · 3 days: 5 / 5")).toBeOnTheScreen();
    expect(screen.getByLabelText("Rest days · 3 days: 3 / 5")).toBeOnTheScreen();
  });

  it("shows totals with their change, and leaves out what was never used", async () => {
    await renderInsights(makeInsights());

    expect(await screen.findByText("+20% vs the same days last week")).toBeOnTheScreen();
    expect(screen.getByText("6 activities")).toBeOnTheScreen();
    expect(screen.getByLabelText("Activities done: Mon 21 Dec 6 activities")).toBeOnTheScreen();
    expect(screen.queryByText("Workouts")).not.toBeOnTheScreen();
  });

  it("names the bar that is touched", async () => {
    await renderInsights(makeInsights());
    const plot = await screen.findByTestId("Activities done plot");
    expect(screen.getByText("Highest: 6 activities, Mon 21 Dec")).toBeOnTheScreen();

    await fireEvent(plot, "layout", { nativeEvent: { layout: { width: 200 } } });
    await fireEvent(plot, "responderGrant", { nativeEvent: { locationX: 50 } });
    expect(screen.getByText("Mon 21 Dec: 6 activities")).toBeOnTheScreen();

    // Sunday has not come yet, so it has no value rather than zero.
    await fireEvent(plot, "responderMove", { nativeEvent: { locationX: 260 } });
    expect(screen.getByText("Sun 27 Dec: Nothing logged")).toBeOnTheScreen();
  });

  it("shows a metric's average, days logged and goal", async () => {
    await renderInsights(
      makeInsights({
        metrics: [
          {
            metricId: "sleep",
            name: "Sleep",
            unit: "hours",
            goalMin: 7,
            goalMax: null,
            average: 7.25,
            previousAverage: null,
            daysLogged: 1,
            buckets: [7.25, null],
          },
        ],
      }),
    );

    expect(await screen.findByText("7.25 hours")).toBeOnTheScreen();
    expect(
      screen.getByText("1 day logged · Nothing logged for the same days last week"),
    ).toBeOnTheScreen();
    expect(screen.getByText(/Goal at least 7 hours/)).toBeOnTheScreen();
  });

  it("moves between periods but not into the future", async () => {
    const { sent, user } = await renderInsights(makeInsights());
    expect(await screen.findByText("21 Dec – 27 Dec")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Next week" })).toBeDisabled();

    await user.press(screen.getByRole("button", { name: "Previous week" }));
    expect(screen.getByText("14 Dec – 20 Dec")).toBeOnTheScreen();
    await user.press(screen.getByRole("button", { name: "This week" }));
    await user.press(screen.getByRole("radio", { name: "Year" }));
    expect(screen.getByText("2026")).toBeOnTheScreen();
    await screen.findByText("6 activities");

    const asked = sent
      .filter((request) => request.path === "/v1/insights")
      .map(({ query }) => `${query.get("period") ?? ""} ${query.get("date") ?? ""}`);
    expect(new Set(asked)).toEqual(
      new Set(["WEEK 2026-12-21", "WEEK 2026-12-14", "YEAR 2026-01-01"]),
    );
  });

  it("explains an empty period and a failed one", async () => {
    await renderInsights(makeInsights({ totals: NOTHING, previousTotals: NOTHING }));
    expect(await screen.findByText(/^Nothing logged in this week/)).toBeOnTheScreen();
    await screen.unmount();

    await renderInsights(makeInsights(), (request) =>
      request.path === "/v1/insights" ? problem(500, "Server error", "") : undefined,
    );
    expect(await screen.findByText(/^Could not load your insights/)).toBeOnTheScreen();
  });
});
