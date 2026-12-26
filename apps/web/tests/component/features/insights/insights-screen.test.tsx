import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InsightsScreen } from "@/features/insights/components/insights-screen";
import type { InsightPeriod, Insights } from "@/features/insights/types";
import { apiUrl } from "@tests/support/api-url";
import { TEST_USER } from "@tests/support/fixtures";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

/** Answers with `insights` and records which periods were asked for. */
function useInsightsApi(insights: Insights) {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)),
    http.get(apiUrl("/v1/insights"), ({ request }) => {
      const query = new URL(request.url).searchParams;
      const period = query.get("period") ?? "";
      const first = query.get("date") ?? "";
      asked.push(`${period} ${first}`);
      return HttpResponse.json({
        ...insights,
        period: period as InsightPeriod,
        range: { ...insights.range, first },
      });
    }),
  );
  return asked;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-26T06:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("InsightsScreen", () => {
  it("shows totals with their change, and leaves out what was never used", async () => {
    useInsightsApi(makeInsights());
    renderWithProviders(<InsightsScreen />);

    const card = await screen.findByRole("article", { name: "Activities done" });
    await waitFor(() => {
      // The big number, once it has counted up; the table has it too.
      expect(within(card).getAllByText("6 activities")).toHaveLength(2);
    });
    expect(within(card).getByText("+20% vs the same days last week")).toBeInTheDocument();
    expect(
      within(card).getByRole("img", {
        name: "Activities done: highest 6 activities, Mon 21 Dec",
      }),
    ).toBeInTheDocument();
    // Sunday has not come yet, so it has no value rather than zero.
    expect(within(card).getByRole("row", { name: "Sun 27 Dec —" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Workouts" })).not.toBeInTheDocument();
  });

  it("shows a metric's average, days logged and goal", async () => {
    useInsightsApi(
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
    renderWithProviders(<InsightsScreen />);

    const card = await screen.findByRole("article", { name: "Sleep, daily average" });
    expect(
      within(card).getByText("1 day logged · Nothing logged for the same days last week"),
    ).toBeInTheDocument();
    expect(within(card).getByText("Goal at least 7 hours")).toBeInTheDocument();
  });

  it("moves between periods but not into the future", async () => {
    const asked = useInsightsApi(makeInsights());
    renderWithProviders(<InsightsScreen />);
    const user = userEvent.setup();
    expect(await screen.findByRole("heading", { name: "21 Dec – 27 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next week" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(screen.getByRole("heading", { name: "14 Dec – 20 Dec" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next week" })).toBeEnabled();
    await user.click(screen.getByRole("radio", { name: "Year" }));
    expect(screen.getByRole("heading", { name: "2026" })).toBeInTheDocument();
    await screen.findByRole("article", { name: "Activities done" });

    expect(asked).toEqual(["WEEK 2026-12-21", "WEEK 2026-12-14", "YEAR 2026-01-01"]);
  });

  it.each([
    ["2026-12-16", "14 Dec – 20 Dec"],
    ["2027-01-04", "21 Dec – 27 Dec"],
    ["nonsense", "21 Dec – 27 Dec"],
  ])("asked for the week of %s, opens %s", async (requestedWeek, title) => {
    useInsightsApi(makeInsights());
    renderWithProviders(<InsightsScreen requestedWeek={requestedWeek} />);

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
  });

  it("explains an empty period", async () => {
    useInsightsApi(makeInsights({ totals: NOTHING, previousTotals: NOTHING }));
    renderWithProviders(<InsightsScreen />);

    expect(await screen.findByText(/^Nothing logged in this week/)).toBeInTheDocument();
  });

  it("offers a retry when loading fails", async () => {
    useInsightsApi(makeInsights());
    server.use(http.get(apiUrl("/v1/insights"), () => HttpResponse.error(), { once: true }));
    renderWithProviders(<InsightsScreen />);

    expect(await screen.findByText(/We could not load your insights/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByRole("article", { name: "Activities done" })).toBeInTheDocument();
  });

  it("puts mood next to sleep once there are enough days", async () => {
    const buckets = [21, 22, 23, 24, 25, 26].map((day) => ({
      start: `2026-12-${String(day)}`,
      totals: NOTHING,
    }));
    const metric = (name: string, unit: string, values: number[]) => ({
      metricId: `0194f0c2-0000-7000-8000-${name.toLowerCase()}`,
      name,
      unit,
      goalMin: null,
      goalMax: null,
      average: 5,
      previousAverage: null,
      daysLogged: values.length,
      buckets: values,
    });
    useInsightsApi(
      makeInsights({
        buckets,
        metrics: [
          metric("Mood", "1-5", [5, 4, 5, 2, 3, 3]),
          metric("Sleep", "hours", [8, 7, 7.5, 5, 6, 6.5]),
        ],
      }),
    );
    renderWithProviders(<InsightsScreen />);

    const card = await screen.findByRole("article", { name: "Mood after sleep" });
    expect(card).toHaveTextContent("After 7 hours or more · 3 days4.7 / 5");
    expect(card).toHaveTextContent("After less sleep · 3 days2.7 / 5");
    expect(screen.queryByRole("article", { name: "Mood and training" })).not.toBeInTheDocument();
  });
});
