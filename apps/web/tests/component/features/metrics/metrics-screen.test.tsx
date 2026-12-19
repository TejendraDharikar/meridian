import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetricsScreen } from "@/features/metrics/components/metrics-screen";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMetricApi } from "@tests/support/fake-metric-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

// Pin the clock (Date only, so user-event timers stay real): today is 28 Nov in Kathmandu.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-28T06:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const SLEEP = makeMetric({ name: "Sleep", unit: "hours" });
const WATER = makeMetric({ name: "Water", unit: "glasses" });
const ENTRIES = [
  makeEntry({ metricId: SLEEP.id, date: "2026-11-26", value: 6.5 }),
  makeEntry({ metricId: SLEEP.id, date: "2026-11-27", value: 7 }),
  makeEntry({ metricId: SLEEP.id, date: "2026-11-28", value: 7.5 }),
  makeEntry({ metricId: SLEEP.id, date: "2026-10-01", value: 9 }),
  makeEntry({ metricId: WATER.id, date: "2026-11-25", value: 8 }),
];

function card(name: string) {
  return screen.getByRole("article", { name });
}

function chart() {
  return within(screen.getByRole("region", { name: "Metrics overview" })).getByRole("img");
}

function serverError() {
  return HttpResponse.json(problem(500, "Internal Server Error"), {
    status: 500,
    headers: PROBLEM_HEADERS,
  });
}

describe("MetricsScreen", () => {
  it("shows each metric's latest value, today's progress and the first metric's trend", async () => {
    useFakeMetricApi({ metrics: [WATER, SLEEP], entries: ENTRIES });

    renderWithProviders(<MetricsScreen />);

    expect(await screen.findByText("1 of 2 logged today")).toBeInTheDocument();
    expect(card("Sleep")).toHaveTextContent("7.5 hours");
    expect(within(card("Sleep")).getByText("Today · +0.5 since yesterday")).toBeInTheDocument();
    expect(within(card("Water")).getByText("Wed 25 Nov")).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(
      "Sleep: 3 days logged, from 6.5 hours to 7.5 hours, latest 7.5 hours on Sat 28 Nov",
    );
  });

  it("switches the chart range and the selected metric", async () => {
    const user = userEvent.setup();
    useFakeMetricApi({ metrics: [WATER, SLEEP], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);
    await screen.findByText("1 of 2 logged today");

    await user.click(screen.getByRole("button", { name: "90 days" }));
    expect(screen.getByRole("button", { name: "90 days" })).toHaveAttribute("aria-pressed", "true");
    expect(chart()).toHaveAccessibleName(/^Sleep: 4 days logged, from 6.5 hours to 9 hours/);

    await user.click(screen.getByRole("button", { name: "7 days" }));
    expect(chart()).toHaveAccessibleName(/^Sleep: 3 days logged/);

    await user.click(screen.getByRole("button", { name: "Show Water trend" }));
    expect(chart()).toHaveAccessibleName(/^Water: 1 day logged/);
    expect(screen.getByRole("heading", { name: "Water history" })).toBeInTheDocument();
  });

  it("logs today's value at once and saves it for the user's today", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [WATER, SLEEP], entries: ENTRIES });
    server.use(
      http.put(apiUrl("/v1/metrics/:metricId/entries/:date"), async ({ request, params }) => {
        await delay(50);
        const body: unknown = await request.json();
        api.requests.push({ method: "PUT", path: new URL(request.url).pathname, body });
        return HttpResponse.json(
          makeEntry({ metricId: String(params.metricId), date: String(params.date), value: 6 }),
        );
      }),
    );
    renderWithProviders(<MetricsScreen />);
    await screen.findByText("1 of 2 logged today");

    await user.type(within(card("Water")).getByLabelText("Today's Water"), "6");
    await user.click(within(card("Water")).getByRole("button", { name: "Log" }));

    // Shown before the server answers.
    expect(card("Water")).toHaveTextContent("6 glasses");
    expect(screen.getByText("2 of 2 logged today")).toBeInTheDocument();
    await waitFor(() => {
      expect(api.requests).toContainEqual({
        method: "PUT",
        path: `/v1/metrics/${WATER.id}/entries/2026-11-28`,
        body: { value: 6 },
      });
    });
  });

  it("rolls back a failed save and says so", async () => {
    const user = userEvent.setup();
    useFakeMetricApi({ metrics: [WATER], entries: ENTRIES });
    server.use(http.put(apiUrl("/v1/metrics/:metricId/entries/:date"), serverError));
    renderWithProviders(<MetricsScreen />);
    await screen.findByText("0 of 1 logged today");

    await user.type(screen.getByLabelText("Today's Water"), "3");
    await user.click(screen.getByRole("button", { name: "Log" }));

    expect(await within(card("Water")).findByRole("alert")).toHaveTextContent("It has been undone");
    expect(card("Water")).toHaveTextContent("8 glasses");
    expect(screen.getByText("0 of 1 logged today")).toBeInTheDocument();
  });

  it("refuses a value that is not a number without calling the API", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [WATER] });
    renderWithProviders(<MetricsScreen />);

    await user.click(await screen.findByRole("button", { name: "Log" }));

    expect(screen.getByText("Enter a number, such as 7.5")).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it("logs an earlier day from the history, but not a day after today", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [SLEEP], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);
    expect(await screen.findByRole("heading", { name: "Sleep history" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Log Sleep for a day" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add a past day" }));
    const form = screen.getByRole("form", { name: "Log Sleep for a day" });
    const day = within(form).getByLabelText("Day");
    // Starts on yesterday; today is logged from the card.
    expect(day).toHaveValue("2026-11-27");

    await user.clear(day);
    await user.type(day, "2026-11-29");
    await user.type(within(form).getByLabelText("Value (hours)"), "8");
    await user.click(within(form).getByRole("button", { name: "Save day" }));
    expect(within(form).getByText("Choose today or an earlier day")).toBeInTheDocument();
    expect(api.requests).toEqual([]);

    await user.clear(day);
    await user.type(day, "2026-11-20");
    await user.click(within(form).getByRole("button", { name: "Save day" }));

    const values = screen.getByRole("list", { name: "Sleep values" });
    expect(await within(values).findByText("Fri 20 Nov")).toBeInTheDocument();
    expect(api.state.entries).toContainEqual(
      expect.objectContaining({ metricId: SLEEP.id, date: "2026-11-20", value: 8 }),
    );

    await user.click(within(form).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: "Add a past day" })).toBeInTheDocument();
  });

  it("shows the newest week of values and the rest on request", async () => {
    const user = userEvent.setup();
    const tenDays = Array.from({ length: 10 }, (_, index) =>
      makeEntry({ metricId: SLEEP.id, date: `2026-11-${String(19 + index)}`, value: 7 }),
    );
    useFakeMetricApi({ metrics: [SLEEP], entries: tenDays });
    renderWithProviders(<MetricsScreen />);

    const values = await screen.findByRole("list", { name: "Sleep values" });
    expect(within(values).getAllByRole("listitem")).toHaveLength(7);
    expect(within(values).getByText("Sat 28 Nov")).toBeInTheDocument();
    expect(within(values).queryByText("Thu 19 Nov")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all 10 values" }));
    expect(within(values).getAllByRole("listitem")).toHaveLength(10);
    expect(within(values).getByText("Thu 19 Nov")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(within(values).getAllByRole("listitem")).toHaveLength(7);
  });

  it("edits and deletes a day's value", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [SLEEP], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);

    await user.click(await screen.findByRole("button", { name: "Edit Sleep for Thu 26 Nov" }));
    const field = screen.getByLabelText("Sleep on Thu 26 Nov");
    await user.clear(field);
    await user.type(field, "5");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("· 5 hours")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Sleep for Fri 27 Nov" }));
    await user.click(
      within(screen.getByRole("group", { name: "Delete Sleep for Fri 27 Nov?" })).getByRole(
        "button",
        { name: "Delete" },
      ),
    );
    // The row slides out first, then the delete is sent.
    await waitFor(() => {
      expect(api.state.entries.some((entry) => entry.date === "2026-11-27")).toBe(false);
    });
    expect(screen.queryByRole("button", { name: "Edit Sleep for Fri 27 Nov" })).toBeNull();
  });

  it("adds a metric and selects it, and shows a taken name on the name field", async () => {
    const user = userEvent.setup();
    useFakeMetricApi({ metrics: [SLEEP], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);

    await user.click(await screen.findByRole("button", { name: "New metric" }));
    const form = screen.getByRole("form", { name: "Add a metric" });
    await user.type(within(form).getByLabelText("Name"), "sleep");
    await user.click(within(form).getByRole("button", { name: "Add metric" }));
    expect(
      await within(form).findByText("You already have a metric with this name"),
    ).toBeInTheDocument();

    await user.clear(within(form).getByLabelText("Name"));
    await user.type(within(form).getByLabelText("Name"), "Weight");
    await user.type(within(form).getByLabelText("Unit (optional)"), "kg");
    await user.click(within(form).getByRole("button", { name: "Add metric" }));

    expect(await screen.findByRole("heading", { name: "Weight history" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show Weight trend" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("form", { name: "Add a metric" })).toBeNull();
  });

  it("shows a metric's goal and the days in a row that met it", async () => {
    const water = makeMetric({ name: "Water", unit: "L", goalMin: 4, goalMax: 5 });
    useFakeMetricApi({
      metrics: [water],
      entries: [
        makeEntry({ metricId: water.id, date: "2026-11-25", value: 3 }),
        makeEntry({ metricId: water.id, date: "2026-11-26", value: 4 }),
        makeEntry({ metricId: water.id, date: "2026-11-27", value: 4.5 }),
      ],
    });
    renderWithProviders(<MetricsScreen />);

    // Today is not logged yet, so the streak counts back from yesterday.
    const waterCard = await screen.findByRole("article", { name: "Water" });
    expect(await within(waterCard).findByText("Goal 4–5 L · 2-day streak")).toBeInTheDocument();
  });

  it("saves a goal with a new metric, and refuses a lower goal above the upper one", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [SLEEP], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);

    await user.click(await screen.findByRole("button", { name: "New metric" }));
    const form = screen.getByRole("form", { name: "Add a metric" });
    await user.type(within(form).getByLabelText("Name"), "Water");
    await user.type(within(form).getByLabelText("Unit (optional)"), "L");
    await user.type(within(form).getByLabelText("Daily goal: at least (optional)"), "5");
    await user.type(within(form).getByLabelText("Daily goal: at most (optional)"), "4");
    await user.click(within(form).getByRole("button", { name: "Add metric" }));

    expect(
      await within(form).findByText("Enter a value at or above the lower goal"),
    ).toBeInTheDocument();
    expect(api.requests.filter((request) => request.method === "POST")).toHaveLength(0);

    await user.clear(within(form).getByLabelText("Daily goal: at most (optional)"));
    await user.type(within(form).getByLabelText("Daily goal: at most (optional)"), "6");
    await user.click(within(form).getByRole("button", { name: "Add metric" }));

    const waterCard = await screen.findByRole("article", { name: "Water" });
    expect(await within(waterCard).findByText("Goal 5–6 L")).toBeInTheDocument();
    expect(api.requests.at(-1)?.body).toMatchObject({ name: "Water", goalMin: 5, goalMax: 6 });
  });

  it("renames a metric and deletes it with its values", async () => {
    const user = userEvent.setup();
    const api = useFakeMetricApi({ metrics: [SLEEP, WATER], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);

    await user.click(await screen.findByRole("button", { name: "Edit metric" }));
    const form = screen.getByRole("form", { name: "Edit Sleep" });
    await user.clear(within(form).getByLabelText("Name"));
    await user.type(within(form).getByLabelText("Name"), "Rest");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("heading", { name: "Rest history" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete metric" }));
    await user.click(
      within(screen.getByRole("group", { name: "Delete Rest?" })).getByRole("button", {
        name: "Delete",
      }),
    );

    expect(await screen.findByRole("heading", { name: "Water history" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Rest" })).toBeNull();
    expect(api.state.entries.every((entry) => entry.metricId !== SLEEP.id)).toBe(true);
  });

  it("shows an empty state with no metrics", async () => {
    useFakeMetricApi({});
    renderWithProviders(<MetricsScreen />);

    expect(await screen.findByText(/No metrics yet/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("shows an error with a retry when metrics fail to load", async () => {
    const user = userEvent.setup();
    useFakeMetricApi({ metrics: [SLEEP] });
    server.use(http.get(apiUrl("/v1/metrics"), serverError, { once: true }));
    renderWithProviders(<MetricsScreen />);

    expect(await screen.findByText(/could not load your metrics/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("article", { name: "Sleep" })).toBeInTheDocument();
  });

  it("says so on the card when its values fail to load", async () => {
    useFakeMetricApi({ metrics: [SLEEP] });
    server.use(http.get(apiUrl("/v1/metrics/:metricId/entries"), serverError));
    renderWithProviders(<MetricsScreen />);

    expect(
      await within(await screen.findByRole("article", { name: "Sleep" })).findByText(
        "Values could not load",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Some values could not be loaded/)).toBeInTheDocument();
    expect(screen.getByText("Values could not load.")).toBeInTheDocument();
    expect(screen.queryByText("Loading values…")).toBeNull();
  });

  it("gives the history's parts their own keys, and resets them when the metric changes", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    useFakeMetricApi({ metrics: [SLEEP, WATER], entries: ENTRIES });
    renderWithProviders(<MetricsScreen />);
    await screen.findByRole("list", { name: "Sleep values" });

    await user.click(screen.getByRole("button", { name: "Add a past day" }));
    expect(screen.getByRole("form", { name: "Log Sleep for a day" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show Water trend" }));

    // A new metric starts with the past-day form closed again.
    expect(await screen.findByRole("list", { name: "Water values" })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: /for a day$/ })).not.toBeInTheDocument();
    const duplicateKeyWarnings = consoleError.mock.calls.filter((call) =>
      String(call[0]).includes("same key"),
    );
    expect(duplicateKeyWarnings).toEqual([]);
    consoleError.mockRestore();
  });
});
